import { Pressable, StyleSheet, View } from 'react-native';

import type { Course } from '@/db/courses';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

type CourseCardProps = {
  course: Course;
  /** Aynı gün başka bir dersle saat çakışması varsa gösterilen uyarı. */
  conflicting?: boolean;
  /** Karta dokunma (düzenleme gibi). Verilmezse kart statiktir. */
  onPress?: () => void;
  /** Silme eylemi; verilirse kartta "Sil" düğmesi görünür. */
  onDelete?: () => void;
};

/** Ders listelerinde kullanılan tek satırlık ders kartı. */
export function CourseCard({ course, conflicting = false, onPress, onDelete }: CourseCardProps) {
  const theme = useTheme();

  const cardContent = (
    <>
      <View style={styles.topRow}>
        <ThemedText type="smallBold" themeColor="primary" style={styles.time}>
          {course.startTime} – {course.endTime}
        </ThemedText>
        {conflicting ? (
          <View style={[styles.badge, { backgroundColor: theme.warningSoft }]}>
            <ThemedText type="small" themeColor="warning" style={styles.badgeText}>
              ⚠ Çakışıyor
            </ThemedText>
          </View>
        ) : null}
      </View>
      <ThemedText type="default" themeColor="text">
        {course.name}
      </ThemedText>
      <View style={styles.bottomRow}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.classroom}>
          {course.classroom ? `📍 ${course.classroom}` : 'Sınıf belirtilmedi'}
        </ThemedText>
        {onDelete ? (
          <Pressable
            accessibilityLabel={`${course.name} dersini sil`}
            accessibilityRole="button"
            onPress={onDelete}
            style={({ pressed }) => [
              styles.deleteButton,
              { backgroundColor: theme.dangerSoft, opacity: pressed ? 0.7 : 1 },
            ]}>
            <ThemedText type="small" themeColor="danger">
              Sil
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityLabel={`${course.name}, ${course.startTime} - ${course.endTime}`}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
        <ThemedView type="card" style={[styles.card, { borderColor: theme.border }]}>
          {cardContent}
        </ThemedView>
      </Pressable>
    );
  }

  return (
    <ThemedView type="card" style={[styles.card, { borderColor: theme.border }]}>
      {cardContent}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.medium,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  time: {
    fontVariant: ['tabular-nums'],
  },
  badge: {
    borderRadius: Radius.round,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 16,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  classroom: {
    flexShrink: 1,
  },
  deleteButton: {
    borderRadius: Radius.small,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 2,
  },
});
