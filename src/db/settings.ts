import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Uygulama ayarları (settings tablosu: anahtar-değer).
 * Bildirim tercihleri burada saklanır; değerler cihazdan çıkmaz.
 */

export type AppSettings = {
  /** Ders hatırlatmaları açık mı? */
  notifyCourses: boolean;
  /** Ders başlamadan kaç dakika önce hatırlatılsın. */
  courseLeadMinutes: number;
  /** Ödev hatırlatmaları açık mı? */
  notifyAssignments: boolean;
  /** Ödev teslimine kaç saat kala hatırlatılsın. */
  assignmentLeadHours: number;
  /** Sınav hatırlatmaları açık mı? */
  notifyExams: boolean;
  /** Sınavdan kaç saat önce hatırlatılsın. */
  examLeadHours: number;
};

export const DEFAULT_SETTINGS: AppSettings = {
  notifyCourses: true,
  courseLeadMinutes: 15,
  notifyAssignments: true,
  assignmentLeadHours: 24,
  notifyExams: true,
  examLeadHours: 24,
};

export async function loadSettings(db: SQLiteDatabase): Promise<AppSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const stored: Record<string, string> = {};
  for (const row of rows) {
    stored[row.key] = row.value;
  }

  const bool = (key: keyof AppSettings, fallback: boolean) =>
    key in stored ? stored[key] === '1' : fallback;
  const num = (key: keyof AppSettings, fallback: number) => {
    const parsed = Number(stored[key]);
    return key in stored && Number.isFinite(parsed) ? parsed : fallback;
  };

  return {
    notifyCourses: bool('notifyCourses', DEFAULT_SETTINGS.notifyCourses),
    courseLeadMinutes: num('courseLeadMinutes', DEFAULT_SETTINGS.courseLeadMinutes),
    notifyAssignments: bool('notifyAssignments', DEFAULT_SETTINGS.notifyAssignments),
    assignmentLeadHours: num('assignmentLeadHours', DEFAULT_SETTINGS.assignmentLeadHours),
    notifyExams: bool('notifyExams', DEFAULT_SETTINGS.notifyExams),
    examLeadHours: num('examLeadHours', DEFAULT_SETTINGS.examLeadHours),
  };
}

export async function saveSetting<K extends keyof AppSettings>(
  db: SQLiteDatabase,
  key: K,
  value: AppSettings[K]
): Promise<void> {
  const text = typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    text
  );
}
