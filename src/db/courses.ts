import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Ders (courses) tablosu için veri erişim katmanı.
 * Tüm sorgular parametre bağlama (prepared statement) ile
 * SQL enjeksiyonuna karşı korumalı çalışır.
 */

/** Kayıtlı ders. Gün: 0 = Pazartesi ... 6 = Pazar. Saatler "HH:MM". */
export type Course = {
  id: number;
  name: string;
  day: number;
  startTime: string;
  endTime: string;
  classroom: string | null;
};

/** Yeni ders ekleme / düzenleme için girdi. */
export type CourseDraft = {
  name: string;
  day: number;
  startTime: string;
  endTime: string;
  classroom?: string;
};

type CourseRow = {
  id: number;
  name: string;
  day: number;
  start_time: string;
  end_time: string;
  classroom: string | null;
};

const COURSE_COLUMNS = 'id, name, day, start_time, end_time, classroom';

function rowToCourse(row: CourseRow): Course {
  return {
    id: row.id,
    name: row.name,
    day: row.day,
    startTime: row.start_time,
    endTime: row.end_time,
    classroom: row.classroom,
  };
}

function normalizeDraft(draft: CourseDraft) {
  return {
    name: draft.name.trim(),
    day: draft.day,
    startTime: draft.startTime,
    endTime: draft.endTime,
    classroom: draft.classroom?.trim() ? draft.classroom.trim() : null,
  };
}

/** Tüm dersleri güne ve başlangıç saatine göre sıralı getirir. */
export async function listCourses(db: SQLiteDatabase): Promise<Course[]> {
  const rows = await db.getAllAsync<CourseRow>(
    `SELECT ${COURSE_COLUMNS} FROM courses ORDER BY day ASC, start_time ASC`
  );
  return rows.map(rowToCourse);
}

export async function createCourse(db: SQLiteDatabase, draft: CourseDraft): Promise<number> {
  const course = normalizeDraft(draft);
  const result = await db.runAsync(
    `INSERT INTO courses (name, day, start_time, end_time, classroom) VALUES (?, ?, ?, ?, ?)`,
    course.name,
    course.day,
    course.startTime,
    course.endTime,
    course.classroom
  );
  return Number(result.lastInsertRowId);
}

export async function updateCourse(
  db: SQLiteDatabase,
  id: number,
  draft: CourseDraft
): Promise<void> {
  const course = normalizeDraft(draft);
  await db.runAsync(
    `UPDATE courses SET name = ?, day = ?, start_time = ?, end_time = ?, classroom = ? WHERE id = ?`,
    course.name,
    course.day,
    course.startTime,
    course.endTime,
    course.classroom,
    id
  );
}

export async function deleteCourse(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM courses WHERE id = ?`, id);
}

/**
 * Taslakla aynı gün ve saat aralığında çakışan dersleri getirir.
 * excludeId verilirse o ders hariç tutulur (düzenleme sırasında
 * dersin kendisiyle çakışması göz ardı edilir).
 *
 * Çakışma koşulu: mevcut.start < taslak.bitiş VE mevcut.bitiş > taslak.başlangıç
 */
export async function findConflictingCourses(
  db: SQLiteDatabase,
  draft: CourseDraft,
  excludeId?: number
): Promise<Course[]> {
  const course = normalizeDraft(draft);
  const rows = await db.getAllAsync<CourseRow>(
    `SELECT ${COURSE_COLUMNS} FROM courses
     WHERE day = ? AND start_time < ? AND end_time > ? AND id != ?`,
    course.day,
    course.endTime,
    course.startTime,
    excludeId ?? -1
  );
  return rows.map(rowToCourse);
}
