import { Pressable, StyleSheet, View } from 'react-native';

import type { Task } from '@/db/tasks';
import { formatDateText } from '@/constants/dates';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fromDateKey } from '@/lib/calendar';
import { getDueInfo } from '@/lib/task-utils';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

type TaskCardProps = {
  task: Task;
  /** Karta dokunma (düzenleme). */
  onPress?: () => void;
  /** Ödevler için "tamamlandı / bekliyor" değiştirme. */
  onToggleDone?: () => void;
  onDelete?: () => void;
};

/** Ödev ve sınav listelerinde kullanılan kart. */
export function TaskCard({ task, onPress, onToggleDone, onDelete }: TaskCardProps) {
  const theme = useTheme();
  const info = getDueInfo(task);
  const isAssignment = task.kind === 'assignment';
  const completed = isAssignment && task.done;

  const badgeBg = info.overdue ? theme.dangerSoft : info.soon ? theme.warningSoft : theme.primarySoft;
  const badgeColor = info.overdue ? 'danger' : info.soon ? 'warning' : 'primary';

  return (
    <ThemedView type="card" style={[styles.card, { borderColor: theme.border }]}>
      <Pressable
        accessibilityLabel={`${task.title}, düzenle`}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.body, { opacity: pressed ? 0.85 : 1 }]}>
        <View style={styles.topRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {isAssignment ? '📝 Ödev' : '🎓 Sınav'}
            {task.courseName ? ` · ${task.courseName}` : ''}
          </ThemedText>
          <View style={[styles.badge, { backgroundColor: completed ? theme.successSoft : badgeBg }]}>
            <ThemedText type="small" themeColor={completed ? 'success' : badgeColor} style={styles.badgeText}>
              {info.label}
            </ThemedText>
          </View>
        </View>

        <ThemedText
          type="default"
          themeColor={completed ? 'textSecondary' : 'text'}
          style={completed ? styles.strike : undefined}>
          {task.title}
        </ThemedText>

        <ThemedText type="small" themeColor="textSecondary">
          {formatDateText(fromDateKey(task.dueDate))} · {task.dueTime}
        </ThemedText>
      </Pressable>

      <View style={styles.actions}>
        {isAssignment && onToggleDone ? (
          <Pressable
            accessibilityLabel={completed ? 'Bekliyor olarak işaretle' : 'Tamamlandı olarak işaretle'}
            accessibilityRole="button"
            onPress={onToggleDone}
            style={({ pressed }) => [
              styles.actionButton,
              { backgroundColor: completed ? theme.backgroundElement : theme.successSoft, opacity: pressed ? 0.7 : 1 },
            ]}>
            <ThemedText type="small" themeColor={completed ? 'textSecondary' : 'success'}>
              {completed ? 'Geri al' : '✓ Tamamlandı'}
            </ThemedText>
          </Pressable>
        ) : null}
        {onDelete ? (
          <Pressable
            accessibilityLabel={`${task.title} kaydını sil`}
            accessibilityRole="button"
            onPress={onDelete}
            style={({ pressed }) => [
              styles.actionButton,
              { backgroundColor: theme.dangerSoft, opacity: pressed ? 0.7 : 1 },
            ]}>
            <ThemedText type="small" themeColor="danger">
              Sil
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.medium,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  body: {
    gap: Spacing.one,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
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
  strike: {
    textDecorationLine: 'line-through',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.two,
  },
  actionButton: {
    borderRadius: Radius.small,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 2,
  },
});
