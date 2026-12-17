import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Veritabanı şeması ve sürümlü geçişler (migration).
 *
 * Sürüm yükseltme kuralı:
 * - Yeni tablo/kolon eklerken DATABASE_VERSION bir artırılır ve
 *   `if (currentDbVersion === <eski sürüm>)` bloğu ile geçiş yazılır.
 * - Var olan kullanıcıların verisi asla silinmez.
 */

const DATABASE_VERSION = 4;

export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentDbVersion = result?.user_version ?? 0;

  if (currentDbVersion >= DATABASE_VERSION) {
    return;
  }

  if (currentDbVersion === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = 'wal';
      CREATE TABLE IF NOT EXISTS courses (
        id INTEGER PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        day INTEGER NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        classroom TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_courses_day ON courses(day);
    `);
  }

  // v2: ödev ve sınavlar (tek tablo, kind ile ayrılır).
  // due_date: "YYYY-MM-DD", due_time: "HH:MM", done: 0/1 (yalnızca ödevlerde anlamlı).
  if (currentDbVersion <= 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('assignment', 'exam')),
        title TEXT NOT NULL,
        course_name TEXT,
        due_date TEXT NOT NULL,
        due_time TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_date, due_time);
    `);
  }

  // v3: uygulama ayarları (anahtar-değer; bildirim tercihleri vb.).
  if (currentDbVersion <= 2) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
  }

  // v4: PDF ders notları (dosya cihazda saklanır; tabloda yalnızca bilgisi tutulur).
  if (currentDbVersion <= 3) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        stored_name TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        page_count INTEGER,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
