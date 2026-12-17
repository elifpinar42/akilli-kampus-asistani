import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import type { Course, CourseDraft } from '@/db/courses';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TimeField } from '@/components/time-field';
import { DAYS_SHORT_TR, todayDayIndex } from '@/constants/dates';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { timeToMinutes } from '@/lib/time';
import { useCourses } from '@/providers/courses-provider';

/**
 * Ders ekleme / düzenleme formu (alt sayfa biçimli modal).
 *
 * Form içeriği her açılışta yeniden oluşturulur (remount); böylece
 * alanlar düzenlenen derse göre temiz bir başlangıç durumu alır.
 *
 * Kaydetme akışı:
 * 1. Alan doğrulaması (ad zorunlu, bitiş > başlangıç).
 * 2. Aynı gün çakışan ders varsa kullanıcıyı uyar; onay almadan kaydetme.
 * 3. Kaydet ve kapat.
 */

const DEFAULT_START = '09:00';
const DEFAULT_END = '10:00';

type CourseFormModalProps = {
  visible: boolean;
  /** Düzenlenen ders; null ise yeni ders ekleme modu. */
  course: Course | null;
  onClose: () => void;
};

export function CourseFormModal({ visible, course, onClose }: CourseFormModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <CourseForm key={course?.id ?? 'new'} course={course} onClose={onClose} />
      ) : null}
    </Modal>
  );
}

type CourseFormProps = {
  course: Course | null;
  onClose: () => void;
};

function CourseForm({ course, onClose }: CourseFormProps) {
  const { addCourse, editCourse, conflictsFor } = useCourses();
  const theme = useTheme();

  const [name, setName] = useState(course?.name ?? '');
  const [day, setDay] = useState(course?.day ?? todayDayIndex());
  const [startTime, setStartTime] = useState(course?.startTime ?? DEFAULT_START);
  const [endTime, setEndTime] = useState(course?.endTime ?? DEFAULT_END);
  const [classroom, setClassroom] = useState(course?.classroom ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const draft: CourseDraft = { name, day, startTime, endTime, classroom };

  function validate(): boolean {
    const nextNameError = name.trim() ? null : 'Ders adı gerekli.';
    const nextTimeError =
      timeToMinutes(startTime) >= timeToMinutes(endTime)
        ? 'Bitiş saati başlangıç saatinden sonra olmalı.'
        : null;
    setNameError(nextNameError);
    setTimeError(nextTimeError);
    return !nextNameError && !nextTimeError;
  }

  async function save(ignoreConflicts: boolean): Promise<void> {
    setSaving(true);
    try {
      if (!ignoreConflicts) {
        const conflicts = await conflictsFor(draft, course?.id);
        if (conflicts.length > 0) {
          const conflictSummary = conflicts
            .map((item) => `${item.name} (${item.startTime}–${item.endTime})`)
            .join(', ');
          Alert.alert(
            'Saat çakışması',
            `Seçtiğin saatler şu derslerle çakışıyor: ${conflictSummary}.\n\nYine de kaydetmek istiyor musun?`,
            [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Yine de kaydet', style: 'destructive', onPress: () => save(true) },
            ]
          );
          return;
        }
      }
      if (course) {
        await editCourse(course.id, draft);
      } else {
        await addCourse(draft);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ThemedView type="background" style={styles.modalRoot}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <View style={styles.headerRow}>
            <ThemedText type="subtitle" allowFontScaling>
              {course ? 'Dersi Düzenle' : 'Ders Ekle'}
            </ThemedText>
            <Button title="Kapat" variant="secondary" onPress={onClose} style={styles.closeButton} />
          </View>

          <TextField
            label="Ders adı"
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (nameError) setNameError(null);
            }}
            placeholder="örn. Fizik II"
            autoCapitalize="words"
            error={nameError}
          />

          <View style={styles.fieldGroup}>
            <ThemedText type="smallBold" themeColor="text">
              Gün
            </ThemedText>
            <View style={styles.dayGrid}>
              {DAYS_SHORT_TR.map((dayName, index) => {
                const selected = index === day;
                return (
                  <Pressable
                    key={dayName}
                    accessibilityLabel={`${dayName} günü seç`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setDay(index)}
                    style={({ pressed }) => [
                      styles.dayPill,
                      {
                        backgroundColor: selected ? theme.primary : theme.backgroundElement,
                        borderColor: selected ? theme.primary : theme.border,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}>
                    <ThemedText type="small" themeColor={selected ? 'onPrimary' : 'textSecondary'}>
                      {dayName}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.timeRow}>
            <TimeField
              label="Başlangıç"
              value={startTime}
              onChange={(value) => {
                setStartTime(value);
                if (timeError) setTimeError(null);
              }}
            />
            <TimeField
              label="Bitiş"
              value={endTime}
              onChange={(value) => {
                setEndTime(value);
                if (timeError) setTimeError(null);
              }}
            />
          </View>
          {timeError ? (
            <ThemedText type="small" themeColor="danger" style={styles.timeError}>
              {timeError}
            </ThemedText>
          ) : null}

          <TextField
            label="Sınıf (isteğe bağlı)"
            value={classroom}
            onChangeText={setClassroom}
            placeholder="örn. Mühendislik Fak. B-201"
            autoCapitalize="words"
          />

          <View style={styles.actions}>
            <Button
              title={course ? 'Değişiklikleri Kaydet' : 'Ders Ekle'}
              loading={saving}
              onPress={() => validate() && save(false)}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  modalRoot: {
    flex: 1,
    paddingTop: Spacing.four,
  },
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
  closeButton: {
    alignSelf: 'flex-end',
    minHeight: 36,
  },
  fieldGroup: {
    gap: Spacing.two,
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  dayPill: {
    borderRadius: Radius.round,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    minWidth: 56,
    alignItems: 'center',
  },
  timeRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    alignItems: 'flex-start',
  },
  timeError: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: -Spacing.two,
  },
  actions: {
    marginTop: Spacing.two,
  },
});
