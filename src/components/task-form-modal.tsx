import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import type { Task, TaskDraft, TaskKind } from '@/db/tasks';
import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TimeField } from '@/components/time-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { toDateKey } from '@/lib/calendar';
import { useTasks } from '@/providers/tasks-provider';

/**
 * Ödev / sınav ekleme ve düzenleme formu (modal).
 * Form her açılışta yeniden oluşturulur; alanlar düzenlenen kayda göre başlar.
 */

const DEFAULT_TIMES: Record<TaskKind, string> = {
  assignment: '23:55',
  exam: '09:00',
};

type TaskFormModalProps = {
  visible: boolean;
  /** Düzenlenen kayıt; null ise yeni ekleme. */
  task: Task | null;
  /** Yeni kayıt için başlangıç türü. */
  initialKind?: TaskKind;
  onClose: () => void;
};

export function TaskFormModal({ visible, task, initialKind = 'assignment', onClose }: TaskFormModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <TaskForm key={task?.id ?? `new-${initialKind}`} task={task} initialKind={initialKind} onClose={onClose} />
      ) : null}
    </Modal>
  );
}

function TaskForm({
  task,
  initialKind,
  onClose,
}: {
  task: Task | null;
  initialKind: TaskKind;
  onClose: () => void;
}) {
  const { addTask, editTask } = useTasks();
  const theme = useTheme();

  const [kind, setKind] = useState<TaskKind>(task?.kind ?? initialKind);
  const [title, setTitle] = useState(task?.title ?? '');
  const [courseName, setCourseName] = useState(task?.courseName ?? '');
  const [dueDate, setDueDate] = useState(task?.dueDate ?? toDateKey(new Date()));
  const [dueTime, setDueTime] = useState(task?.dueTime ?? DEFAULT_TIMES[initialKind]);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function changeKind(next: TaskKind) {
    // Saat hiç değiştirilmediyse yeni türün varsayılan saatine geç.
    if (dueTime === DEFAULT_TIMES[kind]) {
      setDueTime(DEFAULT_TIMES[next]);
    }
    setKind(next);
  }

  async function save() {
    if (!title.trim()) {
      setTitleError(kind === 'exam' ? 'Sınav adı gerekli.' : 'Ödev başlığı gerekli.');
      return;
    }
    setSaving(true);
    try {
      const draft: TaskDraft = { kind, title, courseName, dueDate, dueTime };
      if (task) {
        await editTask(task.id, draft);
      } else {
        await addTask(draft);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const isExam = kind === 'exam';

  return (
    <ThemedView type="background" style={styles.modalRoot}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.headerRow}>
            <ThemedText type="subtitle" allowFontScaling>
              {task ? 'Kaydı Düzenle' : 'Ödev / Sınav Ekle'}
            </ThemedText>
            <Button title="Kapat" variant="secondary" onPress={onClose} style={styles.closeButton} />
          </View>

          <View style={styles.kindRow}>
            {(['assignment', 'exam'] as const).map((option) => {
              const selected = option === kind;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => changeKind(option)}
                  style={({ pressed }) => [
                    styles.kindPill,
                    {
                      backgroundColor: selected ? theme.primary : theme.backgroundElement,
                      borderColor: selected ? theme.primary : theme.border,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}>
                  <ThemedText type="smallBold" themeColor={selected ? 'onPrimary' : 'textSecondary'}>
                    {option === 'assignment' ? '📝 Ödev' : '🎓 Sınav'}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          <TextField
            label={isExam ? 'Sınav adı' : 'Ödev başlığı'}
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              if (titleError) setTitleError(null);
            }}
            placeholder={isExam ? 'örn. Vize sınavı' : 'örn. Veri tabanı proje ödevi'}
            autoCapitalize="sentences"
            error={titleError}
          />

          <TextField
            label="Ders (isteğe bağlı)"
            value={courseName}
            onChangeText={setCourseName}
            placeholder="örn. Veri Tabanı"
            autoCapitalize="words"
          />

          <DateField label={isExam ? 'Sınav tarihi' : 'Teslim tarihi'} value={dueDate} onChange={setDueDate} />

          <View style={styles.timeRow}>
            <TimeField
              label={isExam ? 'Sınav saati' : 'Teslim saati'}
              value={dueTime}
              onChange={setDueTime}
              minHour={0}
              maxHour={23}
            />
          </View>

          <View style={styles.actions}>
            <Button
              title={task ? 'Değişiklikleri Kaydet' : isExam ? 'Sınav Ekle' : 'Ödev Ekle'}
              loading={saving}
              onPress={save}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  modalRoot: { flex: 1, paddingTop: Spacing.four },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  closeButton: { alignSelf: 'flex-end', minHeight: 36 },
  kindRow: { flexDirection: 'row', gap: Spacing.two },
  kindPill: {
    flex: 1,
    borderRadius: Radius.round,
    borderWidth: 1,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  timeRow: { flexDirection: 'row' },
  actions: { marginTop: Spacing.two },
});
