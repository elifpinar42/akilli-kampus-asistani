import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, Switch, View } from 'react-native';

import type { AppSettings } from '@/db/settings';
import { Button } from '@/components/button';
import { Stepper } from '@/components/time-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  getPermissionState,
  requestPermission,
  rescheduleAll,
  scheduledCount,
  type PermissionState,
} from '@/lib/notifications';
import { useCourses } from '@/providers/courses-provider';
import { useSettings } from '@/providers/settings-provider';
import { useTasks } from '@/providers/tasks-provider';

const COURSE_LEAD_OPTIONS = [5, 10, 15, 30, 60];
const HOUR_OPTIONS = [1, 3, 6, 12, 24, 48];

/** Seçenek listesinde bir adım ileri/geri (uçlarda durur). */
function stepOption(options: number[], current: number, direction: 1 | -1): number {
  const index = options.indexOf(current);
  const base = index === -1 ? options.findIndex((o) => o >= current) : index;
  const next = Math.min(options.length - 1, Math.max(0, (base === -1 ? 0 : base) + direction));
  return options[next];
}

/** Profil ekranındaki bildirim tercihleri bölümü. */
export function NotificationSettings() {
  const theme = useTheme();
  const { settings, updateSetting } = useSettings();
  const { courses } = useCourses();
  const { tasks } = useTasks();
  const [permission, setPermission] = useState<PermissionState>('undetermined');
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setPermission(await getPermissionState());
      setCount(await scheduledCount());
    } catch {
      // Durum okunamazsa mevcut gösterim korunur.
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    // Kullanıcı ayarlardan izin verip dönünce durumu tazele.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      clearTimeout(first);
      subscription.remove();
    };
  }, [refresh]);

  // Ayar/veri değişince yeniden zamanlama NotificationSync'te olur; sayacı biraz sonra tazele.
  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 800);
    return () => clearTimeout(timer);
  }, [settings, courses, tasks, refresh]);

  async function askPermission() {
    setBusy(true);
    try {
      const result = await requestPermission();
      setPermission(result);
      if (result === 'granted') {
        await rescheduleAll(courses, tasks, settings);
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const toggle = <K extends 'notifyCourses' | 'notifyAssignments' | 'notifyExams'>(
    key: K,
    label: string,
    value: AppSettings[K]
  ) => (
    <View style={styles.toggleRow}>
      <ThemedText type="small" themeColor="text" style={styles.flex}>
        {label}
      </ThemedText>
      <Switch
        accessibilityLabel={label}
        value={Boolean(value)}
        onValueChange={(next) => void updateSetting(key, next as AppSettings[K])}
        trackColor={{ true: theme.primary, false: theme.backgroundSelected }}
      />
    </View>
  );

  const leadRow = (label: string, valueText: string, onDec: () => void, onInc: () => void) => (
    <View style={styles.leadRow}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
        {label}
      </ThemedText>
      <Stepper label={label} value={valueText} onDecrement={onDec} onIncrement={onInc} canDecrement canIncrement />
    </View>
  );

  return (
    <ThemedView type="card" style={[styles.card, { borderColor: theme.border }]}>
      <ThemedText type="smallBold" themeColor="text">
        Bildirimler
      </ThemedText>

      {permission === 'unsupported' ? (
        <ThemedText type="small" themeColor="textSecondary">
          Bildirimler web sürümünde desteklenmez; telefonda (Expo Go) çalışır.
        </ThemedText>
      ) : null}

      {permission === 'undetermined' ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            Hatırlatmaların gelmesi için bildirim izni vermen gerekiyor.
          </ThemedText>
          <Button title="Bildirimlere izin ver" onPress={askPermission} loading={busy} />
        </>
      ) : null}

      {permission === 'denied' ? (
        <>
          <ThemedText type="small" themeColor="danger">
            Bildirim izni kapalı, bu yüzden hatırlatma gelmiyor. Telefon ayarlarından Expo Go
            için bildirimlere izin ver, sonra uygulamaya dön.
          </ThemedText>
          <Button title="Telefon ayarlarını aç" variant="secondary" onPress={() => void Linking.openSettings()} />
        </>
      ) : null}

      {permission === 'granted' ? (
        <ThemedText type="small" themeColor="success">
          İzin verildi · {count} hatırlatma zamanlandı
        </ThemedText>
      ) : null}

      {permission !== 'unsupported' ? (
        <>
          {toggle('notifyCourses', 'Ders hatırlatmaları', settings.notifyCourses)}
          {settings.notifyCourses
            ? leadRow(
                'Ders başlamadan önce',
                `${settings.courseLeadMinutes} dk`,
                () => void updateSetting('courseLeadMinutes', stepOption(COURSE_LEAD_OPTIONS, settings.courseLeadMinutes, -1)),
                () => void updateSetting('courseLeadMinutes', stepOption(COURSE_LEAD_OPTIONS, settings.courseLeadMinutes, 1))
              )
            : null}

          {toggle('notifyAssignments', 'Ödev teslim hatırlatmaları', settings.notifyAssignments)}
          {settings.notifyAssignments
            ? leadRow(
                'Teslimden önce',
                `${settings.assignmentLeadHours} sa`,
                () => void updateSetting('assignmentLeadHours', stepOption(HOUR_OPTIONS, settings.assignmentLeadHours, -1)),
                () => void updateSetting('assignmentLeadHours', stepOption(HOUR_OPTIONS, settings.assignmentLeadHours, 1))
              )
            : null}

          {toggle('notifyExams', 'Sınav hatırlatmaları', settings.notifyExams)}
          {settings.notifyExams
            ? leadRow(
                'Sınavdan önce',
                `${settings.examLeadHours} sa`,
                () => void updateSetting('examLeadHours', stepOption(HOUR_OPTIONS, settings.examLeadHours, -1)),
                () => void updateSetting('examLeadHours', stepOption(HOUR_OPTIONS, settings.examLeadHours, 1))
              )
            : null}

          <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
            Bildirimler telefonda zamanlanır, internet gerekmez. Android pil tasarrufu nedeniyle
            birkaç dakika sapabilir. Expo Go’da yalnızca bu yerel hatırlatmalar çalışır.
          </ThemedText>
        </>
      ) : null}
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
  flex: { flex: 1 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  leadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  note: {
    fontSize: 12,
    lineHeight: 18,
  },
});
