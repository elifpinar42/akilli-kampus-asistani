import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import type { Task, TaskKind } from '@/db/tasks';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { TaskCard } from '@/components/task-card';
import { TaskFormModal } from '@/components/task-form-modal';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTasks } from '@/providers/tasks-provider';

const TABS: { kind: TaskKind; label: string }[] = [
  { kind: 'assignment', label: '📝 Ödevler' },
  { kind: 'exam', label: '🎓 Sınavlar' },
];

/**
 * Ödev & Sınav ekranı:
 * - Ödevler / Sınavlar arasında geçiş
 * - Ödevler: bekleyenler önce (teslim tarihine göre), tamamlananlar sonda
 * - Ekleme, düzenleme (karta dokun), silme (onaylı), ödevi tamamlandı işaretleme
 */
export default function TasksScreen() {
  const { tasks, loading, error, toggleDone, removeTask } = useTasks();
  const theme = useTheme();
  const [kind, setKind] = useState<TaskKind>('assignment');
  const [formVisible, setFormVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const visibleTasks = useMemo(() => {
    const list = tasks.filter((task) => task.kind === kind);
    // Önce bekleyenler (tamamlananlar en sona), kendi içinde tarihe göre (liste zaten sıralı gelir).
    return [...list].sort((a, b) => Number(a.done) - Number(b.done));
  }, [tasks, kind]);

  const pendingCount = tasks.filter((task) => task.kind === 'assignment' && !task.done).length;

  function openAdd() {
    setEditingTask(null);
    setFormVisible(true);
  }

  function openEdit(task: Task) {
    setEditingTask(task);
    setFormVisible(true);
  }

  function confirmDelete(task: Task) {
    Alert.alert(
      task.kind === 'exam' ? 'Sınavı sil' : 'Ödevi sil',
      `"${task.title}" kaydı silinecek. Bu işlem geri alınamaz.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Sil', style: 'destructive', onPress: () => void removeTask(task.id) },
      ]
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title="Ödev & Sınav"
        subtitle={`${pendingCount} bekleyen ödev · ${tasks.filter((t) => t.kind === 'exam').length} sınav`}
      />

      <View style={styles.tabRow}>
        {TABS.map((tab) => {
          const selected = tab.kind === kind;
          return (
            <Pressable
              key={tab.kind}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setKind(tab.kind)}
              style={({ pressed }) => [
                styles.tab,
                {
                  backgroundColor: selected ? theme.primary : theme.card,
                  borderColor: selected ? theme.primary : theme.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <ThemedText type="smallBold" themeColor={selected ? 'onPrimary' : 'textSecondary'}>
                {tab.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {error ? <EmptyState message={error} hint="Uygulamayı yeniden başlatmayı dene." /> : null}

      {!error && !loading && visibleTasks.length === 0 ? (
        <EmptyState
          message={kind === 'exam' ? 'Henüz sınav eklemedin.' : 'Henüz ödev eklemedin.'}
          hint="Aşağıdaki düğmeyle ekleyebilirsin."
        />
      ) : null}

      {visibleTasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          onPress={() => openEdit(task)}
          onToggleDone={() => void toggleDone(task.id, !task.done)}
          onDelete={() => confirmDelete(task)}
        />
      ))}

      <Button title={kind === 'exam' ? '+ Sınav Ekle' : '+ Ödev Ekle'} onPress={openAdd} />

      <ThemedText type="small" themeColor="textSecondary" style={styles.footerNote}>
        İpucu: Düzenlemek için karta dokun. Kayıtların Takvim sekmesinde ve Ana Sayfa’da da görünür.
      </ThemedText>

      <TaskFormModal
        visible={formVisible}
        task={editingTask}
        initialKind={kind}
        onClose={() => setFormVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  tab: {
    flex: 1,
    borderRadius: Radius.round,
    borderWidth: 1,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  footerNote: {
    fontSize: 12,
    lineHeight: 18,
  },
});
