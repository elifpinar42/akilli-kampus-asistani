import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { CourseCard } from '@/components/course-card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { formatDateText, todayDayIndex } from '@/constants/dates';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { upcomingTasks } from '@/lib/task-utils';
import { useCourses } from '@/providers/courses-provider';
import { useTasks } from '@/providers/tasks-provider';
import { TaskCard } from '@/components/task-card';

/**
 * Ana Sayfa: tarihi, bugünün derslerini (günlük program) ve
 * yaklaşan sınav/ödev bölümlerini gösterir.
 * Sınav ve ödev listeleri ilgili aşamalarda gerçek verilerle doldurulacak.
 */
export default function HomeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { courses, loading } = useCourses();
  const { tasks, toggleDone } = useTasks();

  // Ana sayfada en yakın 3 sınav / ödev gösterilir (tamamı Ödev & Sınav sekmesinde).
  const upcomingExams = useMemo(() => upcomingTasks(tasks, 'exam').slice(0, 3), [tasks]);
  const upcomingAssignments = useMemo(() => upcomingTasks(tasks, 'assignment').slice(0, 3), [tasks]);

  const todayCourses = useMemo(
    () =>
      courses
        .filter((course) => course.day === todayDayIndex())
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [courses]
  );

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <ScreenHeader title="Merhaba 👋" subtitle={formatDateText(new Date())} />
        </View>
        <Pressable
          accessibilityLabel="Profil ve ayarlar"
          accessibilityRole="button"
          onPress={() => router.push('/profil')}
          style={({ pressed }) => [styles.profileButton, { backgroundColor: theme.primarySoft, opacity: pressed ? 0.7 : 1 }]}>
          <ThemedText type="smallBold" themeColor="primary">
            👤 Profil
          </ThemedText>
        </Pressable>
      </View>

      <Pressable
        onPress={() => router.push('/asistan')}
        style={({ pressed }) => [styles.aiButton, { backgroundColor: theme.primarySoft, opacity: pressed ? 0.85 : 1 }]}>
        <ThemedText type="smallBold" themeColor="primary">
          🤖 Yapay Zekâ Asistanına Sor
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Ders sorusu sor, PDF özetle, programa doğal dille kayıt ekle
        </ThemedText>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/notlar')}
        style={({ pressed }) => [styles.notesButton, { backgroundColor: theme.card, borderColor: theme.border, opacity: pressed ? 0.85 : 1 }]}>
        <ThemedText type="smallBold" themeColor="text">
          📄 PDF Notlarım
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Ders notlarını PDF olarak kaydet ve aç
        </ThemedText>
      </Pressable>

      <Section title="Bugünkü Dersler" hint={`${todayCourses.length} ders · günlük programın`}>
        {!loading && todayCourses.length === 0 ? (
          <EmptyState
            message="Bugün ders kaydı yok."
            hint="Ders Programı sekmesinden ders ekleyince burada listelenecek."
          />
        ) : null}
        {todayCourses.map((course) => (
          <CourseCard
            key={course.id}
            course={course}
            onPress={() => router.push('/dersler')}
          />
        ))}
      </Section>

      <Section title="Yaklaşan Sınavlar">
        {upcomingExams.length === 0 ? (
          <EmptyState
            message="Yaklaşan sınav bulunmuyor."
            hint="Ödev & Sınav sekmesinden sınav ekleyebilirsin."
            themeColor="card"
          />
        ) : null}
        {upcomingExams.map((task) => (
          <TaskCard key={task.id} task={task} onPress={() => router.push('/odevler')} />
        ))}
      </Section>

      <Section title="Yaklaşan Ödevler">
        {upcomingAssignments.length === 0 ? (
          <EmptyState
            message="Yaklaşan ödev bulunmuyor."
            hint="Ödev & Sınav sekmesinden ödev ekleyebilirsin."
            themeColor="card"
          />
        ) : null}
        {upcomingAssignments.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onPress={() => router.push('/odevler')}
            onToggleDone={() => void toggleDone(task.id, true)}
          />
        ))}
      </Section>

      <ThemedText type="small" themeColor="textSecondary" style={styles.footerNote}>
        Ders programı, takvim, ödev/sınav takibi, bildirimler, PDF notları ve YZ asistanı
        (giriş ve sunucu gerektirir) bu sürümde bulunur.
      </ThemedText>
    </Screen>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <ThemedView type="background" style={styles.section}>
      <ThemedText type="smallBold" themeColor="text">
        {title}
      </ThemedText>
      {hint ? (
        <ThemedText type="small" themeColor="textSecondary">
          {hint}
        </ThemedText>
      ) : null}
      {children}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  headerText: {
    flex: 1,
  },
  profileButton: {
    borderRadius: Radius.round,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  aiButton: {
    borderRadius: Radius.large,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  notesButton: {
    borderRadius: Radius.large,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  section: {
    gap: Spacing.two,
  },
  footerNote: {
    marginTop: Spacing.two,
    fontSize: 12,
    lineHeight: 18,
  },
});
