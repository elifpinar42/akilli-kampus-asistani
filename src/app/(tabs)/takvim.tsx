import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { CourseCard } from '@/components/course-card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { DAYS_SHORT_TR, MONTHS_TR, dayIndexOf, formatDateText } from '@/constants/dates';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addMonths, buildMonthGrid, isSameDay, startOfMonth, toDateKey } from '@/lib/calendar';
import { rangesOverlap } from '@/lib/time';
import { useCourses } from '@/providers/courses-provider';
import { useTasks } from '@/providers/tasks-provider';
import { TaskCard } from '@/components/task-card';

/**
 * Takvim ekranı (ay görünümü):
 * - Önceki/sonraki ay gezinmesi ve "Bugün" kısayolu
 * - Dersi olan günlerde nokta göstergesi (dersler her hafta tekrar eder)
 * - Seçilen günün dersleri altta listelenir
 * Ödev teslimleri ve sınavlar da kendi tarihlerinde (turuncu nokta) görünür.
 */
export default function CalendarScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { courses, loading } = useCourses();
  const { tasks } = useTasks();

  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => new Date());

  const today = new Date();
  const cells = useMemo(() => buildMonthGrid(visibleMonth), [visibleMonth]);

  /** Haftanın her günü için ders sayısı (dersler haftalık tekrar eder). */
  const courseCountByWeekday = useMemo(() => {
    const counts = new Array<number>(7).fill(0);
    for (const course of courses) {
      counts[course.day] += 1;
    }
    return counts;
  }, [courses]);

  /** Ödev/sınavı olan günlerin "YYYY-MM-DD" kümesi (tamamlanan ödevler dahil). */
  const taskDateKeys = useMemo(() => new Set(tasks.map((task) => task.dueDate)), [tasks]);

  const selectedTasks = useMemo(
    () => tasks.filter((task) => task.dueDate === toDateKey(selectedDate)),
    [tasks, selectedDate]
  );

  const selectedCourses = useMemo(
    () =>
      courses
        .filter((course) => course.day === dayIndexOf(selectedDate))
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [courses, selectedDate]
  );

  const conflictingIds = useMemo(() => {
    const ids = new Set<number>();
    for (const a of selectedCourses) {
      for (const b of selectedCourses) {
        if (a.id !== b.id && rangesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) {
          ids.add(a.id);
        }
      }
    }
    return ids;
  }, [selectedCourses]);

  function goToToday() {
    const now = new Date();
    setVisibleMonth(startOfMonth(now));
    setSelectedDate(now);
  }

  function selectDate(date: Date) {
    setSelectedDate(date);
    // Önceki/sonraki ayın gününe dokunulursa o aya geç.
    if (date.getMonth() !== visibleMonth.getMonth()) {
      setVisibleMonth(startOfMonth(date));
    }
  }

  const weeks: (typeof cells)[] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return (
    <Screen>
      <ScreenHeader title="Takvim" subtitle="Ders, ödev ve sınavlarının ay görünümü" />

      <ThemedView type="card" style={[styles.card, { borderColor: theme.border }]}>
        <View style={styles.monthRow}>
          <Pressable
            accessibilityLabel="Önceki ay"
            accessibilityRole="button"
            onPress={() => setVisibleMonth((m) => addMonths(m, -1))}
            style={({ pressed }) => [styles.navButton, { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.7 : 1 }]}>
            <ThemedText type="smallBold">‹</ThemedText>
          </Pressable>

          <ThemedText type="smallBold" themeColor="text" accessibilityRole="header">
            {MONTHS_TR[visibleMonth.getMonth()]} {visibleMonth.getFullYear()}
          </ThemedText>

          <Pressable
            accessibilityLabel="Sonraki ay"
            accessibilityRole="button"
            onPress={() => setVisibleMonth((m) => addMonths(m, 1))}
            style={({ pressed }) => [styles.navButton, { backgroundColor: theme.backgroundElement, opacity: pressed ? 0.7 : 1 }]}>
            <ThemedText type="smallBold">›</ThemedText>
          </Pressable>
        </View>

        <View style={styles.weekRow}>
          {DAYS_SHORT_TR.map((name) => (
            <View key={name} style={styles.cellWrap}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.weekdayLabel}>
                {name}
              </ThemedText>
            </View>
          ))}
        </View>

        {weeks.map((week) => (
          <View key={week[0].date.toISOString()} style={styles.weekRow}>
            {week.map(({ date, inMonth }) => {
              const selected = isSameDay(date, selectedDate);
              const isToday = isSameDay(date, today);
              const hasCourse = courseCountByWeekday[dayIndexOf(date)] > 0;
              const hasTask = taskDateKeys.has(toDateKey(date));
              const textColor = selected ? 'onPrimary' : !inMonth ? 'textSecondary' : 'text';

              return (
                <View key={date.toISOString()} style={styles.cellWrap}>
                  <Pressable
                    accessibilityLabel={formatDateText(date)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => selectDate(date)}
                    style={({ pressed }) => [
                      styles.cell,
                      {
                        backgroundColor: selected ? theme.primary : isToday ? theme.primarySoft : 'transparent',
                        opacity: pressed ? 0.7 : inMonth || selected ? 1 : 0.5,
                      },
                    ]}>
                    <ThemedText type="small" themeColor={textColor} style={styles.dayNumber}>
                      {date.getDate()}
                    </ThemedText>
                    <View style={styles.dotRow}>
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: hasCourse ? (selected ? theme.onPrimary : theme.primary) : 'transparent' },
                        ]}
                      />
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: hasTask ? (selected ? theme.onPrimary : theme.warning) : 'transparent' },
                        ]}
                      />
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}
      </ThemedView>

      <Button title="Bugüne Git" variant="secondary" onPress={goToToday} />

      <View style={styles.daySummaryRow}>
        <ThemedText type="smallBold" themeColor="text">
          {formatDateText(selectedDate)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {`${selectedCourses.length} ders · ${selectedTasks.length} ödev/sınav`}
        </ThemedText>
      </View>

      {!loading && selectedCourses.length === 0 && selectedTasks.length === 0 ? (
        <EmptyState
          message="Bu gün için kayıt yok."
          hint="Ders Programı veya Ödev & Sınav sekmesinden ekleyebilirsin."
        />
      ) : null}

      {selectedTasks.map((task) => (
        <TaskCard key={task.id} task={task} onPress={() => router.push('/odevler')} />
      ))}

      {selectedCourses.map((course) => (
        <CourseCard
          key={course.id}
          course={course}
          conflicting={conflictingIds.has(course.id)}
          onPress={() => router.push('/dersler')}
        />
      ))}

      <ThemedText type="small" themeColor="textSecondary" style={styles.footerNote}>
        Mavi nokta: o gün dersin var. Turuncu nokta: o gün ödev teslimi veya sınav var.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.medium,
    borderWidth: 1,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.one,
  },
  navButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
  },
  cellWrap: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    paddingVertical: Spacing.half,
  },
  weekdayLabel: {
    fontSize: 11,
    lineHeight: 16,
  },
  cell: {
    width: 40,
    height: 44,
    borderRadius: Radius.small,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dayNumber: {
    fontVariant: ['tabular-nums'],
  },
  dotRow: {
    flexDirection: 'row',
    gap: 3,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: Radius.round,
  },
  daySummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerNote: {
    fontSize: 12,
    lineHeight: 18,
  },
});
