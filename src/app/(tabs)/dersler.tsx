import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Course } from '@/db/courses';
import { Button } from '@/components/button';
import { CourseCard } from '@/components/course-card';
import { CourseFormModal } from '@/components/course-form-modal';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { DAYS_SHORT_TR, WEEK_DAYS_TR, todayDayIndex } from '@/constants/dates';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { rangesOverlap } from '@/lib/time';
import { useCourses } from '@/providers/courses-provider';

/**
 * Ders Programı ekranı:
 * - Seçilebilir haftalık gün şeridi (bugün vurgulu, gün başına ders sayısı)
 * - Seçili günün ders listesi (saate göre sıralı)
 * - Ders ekleme / düzenleme (forma dokunarak) ve silme
 * - Aynı gün çakışan dersler kart üzerinde "Çakışıyor" etiketiyle işaretlenir
 */
export default function ScheduleScreen() {
  const { courses, loading, error, removeCourse } = useCourses();
  const theme = useTheme();
  const [selectedDay, setSelectedDay] = useState(todayDayIndex());
  const [formVisible, setFormVisible] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);

  const dayCourses = useMemo(
    () =>
      courses
        .filter((course) => course.day === selectedDay)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [courses, selectedDay]
  );

  const coursesByDay = useMemo(() => {
    const counts = new Array<number>(7).fill(0);
    for (const course of courses) {
      counts[course.day] += 1;
    }
    return counts;
  }, [courses]);

  /** Seçili günde birbiriyle çakışan derslerin id kümesi. */
  const conflictingIds = useMemo(() => {
    const ids = new Set<number>();
    for (const a of dayCourses) {
      for (const b of dayCourses) {
        if (a.id !== b.id && rangesOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) {
          ids.add(a.id);
        }
      }
    }
    return ids;
  }, [dayCourses]);

  const today = todayDayIndex();

  function openAddForm() {
    setEditingCourse(null);
    setFormVisible(true);
  }

  function openEditForm(course: Course) {
    setEditingCourse(course);
    setFormVisible(true);
  }

  function confirmDelete(course: Course) {
    Alert.alert(
      'Dersi sil',
      `"${course.name}" dersi programından kaldırılacak. Bu işlem geri alınamaz.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            removeCourse(course.id);
          },
        },
      ]
    );
  }

  return (
    <Screen>
      <ScreenHeader title="Ders Programı" subtitle="Haftalık derslerini buradan yönet" />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayStrip}>
        {DAYS_SHORT_TR.map((dayName, index) => {
          const selected = index === selectedDay;
          const isToday = index === today;
          const count = coursesByDay[index];
          return (
            <Pressable
              key={dayName}
              accessibilityLabel={`${WEEK_DAYS_TR[index]} gününü seç`}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setSelectedDay(index)}
              style={({ pressed }) => [
                styles.dayPill,
                {
                  backgroundColor: selected
                    ? theme.primary
                    : isToday
                      ? theme.primarySoft
                      : theme.card,
                  borderColor: selected || isToday ? theme.primary : theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <ThemedText
                type="small"
                themeColor={selected ? 'onPrimary' : isToday ? 'primary' : 'textSecondary'}>
                {dayName}
              </ThemedText>
              <ThemedText
                type="small"
                themeColor={selected ? 'onPrimary' : isToday ? 'primary' : 'textSecondary'}
                style={styles.dayCount}>
                {count > 0 ? count : '·'}
              </ThemedText>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.daySummaryRow}>
        <ThemedText type="smallBold" themeColor="text">
          {WEEK_DAYS_TR[selectedDay]}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {dayCourses.length > 0 ? `${dayCourses.length} ders` : 'ders yok'}
          {selectedDay === today ? ' · bugün' : ''}
        </ThemedText>
      </View>

      {error ? <EmptyState message={error} hint="Uygulamayı yeniden başlatmayı dene." /> : null}

      {!error && !loading && dayCourses.length === 0 ? (
        <EmptyState
          message={`${WEEK_DAYS_TR[selectedDay]} günü için ders kaydı yok.`}
          hint="Aşağıdaki düğmeyle bu güne ders ekleyebilirsin."
        />
      ) : null}

      {dayCourses.map((course) => (
        <CourseCard
          key={course.id}
          course={course}
          conflicting={conflictingIds.has(course.id)}
          onPress={() => openEditForm(course)}
          onDelete={() => confirmDelete(course)}
        />
      ))}

      <Button title="+ Ders Ekle" onPress={openAddForm} style={styles.addButton} />

      <ThemedText type="small" themeColor="textSecondary" style={styles.footerNote}>
        İpucu: Bir dersi düzenlemek için kartına dokun. Aynı saatlere gelen dersler
        kart üzerinde Çakışıyor etiketiyle işaretlenir.
      </ThemedText>

      <CourseFormModal
        visible={formVisible}
        course={editingCourse}
        onClose={() => setFormVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  dayStrip: {
    gap: Spacing.two,
    paddingBottom: Spacing.one,
  },
  dayPill: {
    borderRadius: Radius.round,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    minWidth: 52,
    alignItems: 'center',
    gap: Spacing.half,
  },
  dayCount: {
    fontSize: 11,
    lineHeight: 14,
    fontVariant: ['tabular-nums'],
  },
  daySummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addButton: {
    marginTop: Spacing.one,
  },
  footerNote: {
    fontSize: 12,
    lineHeight: 18,
  },
});
