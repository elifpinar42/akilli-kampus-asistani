import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Course } from '@/db/courses';
import type { AppSettings } from '@/db/settings';
import type { Task } from '@/db/tasks';
import { fromDateKey } from '@/lib/calendar';
import { timeToMinutes } from '@/lib/time';

/**
 * Yerel bildirimler (Expo Go'da Android'de çalışır; uzaktan/push bildirim çalışmaz
 * ve bu uygulamada kullanılmaz). Bildirimler cihazda zamanlanır, internet gerekmez.
 *
 * Android notu: Tam zamanlı alarm izni istenmediği için bildirimler birkaç dakika
 * sapmayla gelebilir (Android pil tasarrufu nedeniyle).
 */

export const CHANNEL_ID = 'kampus-hatirlatma';
/** Zamanlanan toplam bildirim sayısı için güvenli üst sınır (Android sınırlarına karşı). */
const MAX_SCHEDULED = 60;

export const notificationsSupported = Platform.OS !== 'web';

export type PlannedNotification = {
  title: string;
  body: string;
  trigger:
    | { kind: 'weekly'; weekday: number; hour: number; minute: number }
    | { kind: 'date'; date: Date };
};

/** Bizim gün indeksi (0 = Pazartesi) → Expo hafta günü (1 = Pazar, 2 = Pazartesi ... 7 = Cumartesi). */
export function toExpoWeekday(day: number): number {
  return ((day + 1) % 7) + 1;
}

/**
 * Ayarlara göre hangi bildirimlerin zamanlanacağını hesaplar (saf fonksiyon).
 * - Dersler: her hafta, başlangıçtan `courseLeadMinutes` dakika önce.
 * - Ödev / sınav: son tarihten `...LeadHours` saat önce, tek seferlik; geçmiş olanlar atlanır.
 */
export function planNotifications(
  courses: Course[],
  tasks: Task[],
  settings: AppSettings,
  now: Date = new Date()
): PlannedNotification[] {
  const planned: PlannedNotification[] = [];

  if (settings.notifyCourses) {
    for (const course of courses) {
      let minutes = timeToMinutes(course.startTime) - settings.courseLeadMinutes;
      let day = course.day;
      if (minutes < 0) {
        // Hatırlatma bir önceki güne düşer (ör. 00:10 dersi için 15 dk önce = önceki gün 23:55).
        minutes += 24 * 60;
        day = (day + 6) % 7;
      }
      planned.push({
        title: `📚 ${course.name}`,
        body: `${settings.courseLeadMinutes} dakika sonra başlıyor (${course.startTime})${
          course.classroom ? ` · ${course.classroom}` : ''
        }`,
        trigger: {
          kind: 'weekly',
          weekday: toExpoWeekday(day),
          hour: Math.floor(minutes / 60),
          minute: minutes % 60,
        },
      });
    }
  }

  for (const task of tasks) {
    const isExam = task.kind === 'exam';
    if (isExam ? !settings.notifyExams : !settings.notifyAssignments) continue;
    if (!isExam && task.done) continue;

    const leadHours = isExam ? settings.examLeadHours : settings.assignmentLeadHours;
    const due = fromDateKey(task.dueDate);
    const [hour, minute] = task.dueTime.split(':').map(Number);
    due.setHours(hour, minute, 0, 0);
    const fire = new Date(due.getTime() - leadHours * 60 * 60 * 1000);
    if (fire.getTime() <= now.getTime()) continue;

    planned.push({
      title: isExam ? `🎓 Sınav yaklaşıyor: ${task.title}` : `📝 Ödev teslimi yaklaşıyor: ${task.title}`,
      body: `${task.courseName ? `${task.courseName} · ` : ''}${task.dueDate.split('-').reverse().join('.')} ${task.dueTime}`,
      trigger: { kind: 'date', date: fire },
    });
  }

  // Tekrarlayan ders hatırlatmaları önce kalsın; tarihli olanlar en yakından sınırlanır.
  const weekly = planned.filter((item) => item.trigger.kind === 'weekly');
  const dated = planned
    .filter((item) => item.trigger.kind === 'date')
    .sort((a, b) => {
      const ta = a.trigger.kind === 'date' ? a.trigger.date.getTime() : 0;
      const tb = b.trigger.kind === 'date' ? b.trigger.date.getTime() : 0;
      return ta - tb;
    });
  return [...weekly, ...dated].slice(0, MAX_SCHEDULED);
}

/** Uygulama açıkken de bildirimin görünmesi için gösterim davranışı. */
export function configureNotificationHandler(): void {
  if (!notificationsSupported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      // Android'de sessiz bildirimler açılır banner olarak gösterilmez.
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Ders, ödev ve sınav hatırlatmaları',
      importance: AndroidImportance.HIGH,
    });
  }
}

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported';

/** Mevcut bildirim izni durumu (izin istemez). */
export async function getPermissionState(): Promise<PermissionState> {
  if (!notificationsSupported) return 'unsupported';
  const result = await Notifications.getPermissionsAsync();
  if (result.granted) return 'granted';
  return result.canAskAgain ? 'undetermined' : 'denied';
}

/** İzin ister (Android 13+ için önce kanal oluşturulur). */
export async function requestPermission(): Promise<PermissionState> {
  if (!notificationsSupported) return 'unsupported';
  await ensureChannel();
  const result = await Notifications.requestPermissionsAsync();
  if (result.granted) return 'granted';
  return result.canAskAgain ? 'undetermined' : 'denied';
}

/** Şu an zamanlanmış bildirim sayısı. */
export async function scheduledCount(): Promise<number> {
  if (!notificationsSupported) return 0;
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}

/**
 * Önceki tüm zamanlanmış bildirimleri silip güncel plana göre yeniden zamanlar.
 * Zamanlanan bildirim sayısını döndürür; izin yoksa hiçbir şey zamanlamaz (0).
 */
export async function rescheduleAll(
  courses: Course[],
  tasks: Task[],
  settings: AppSettings
): Promise<number> {
  if (!notificationsSupported) return 0;
  if ((await getPermissionState()) !== 'granted') {
    await Notifications.cancelAllScheduledNotificationsAsync();
    return 0;
  }

  await ensureChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();

  const plan = planNotifications(courses, tasks, settings);
  let count = 0;
  for (const item of plan) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: { title: item.title, body: item.body },
        trigger:
          item.trigger.kind === 'weekly'
            ? {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday: item.trigger.weekday,
                hour: item.trigger.hour,
                minute: item.trigger.minute,
                channelId: CHANNEL_ID,
              }
            : {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: item.trigger.date,
                channelId: CHANNEL_ID,
              },
      });
      count += 1;
    } catch {
      // Tek bir bildirim zamanlanamazsa diğerleri etkilenmesin.
    }
  }
  return count;
}
