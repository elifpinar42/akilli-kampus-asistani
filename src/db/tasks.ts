import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Ödev ve sınav (tasks) tablosu için veri erişim katmanı.
 * Tüm sorgular parametre bağlama ile SQL enjeksiyonuna karşı korumalıdır.
 */

export type TaskKind = 'assignment' | 'exam';

/** Kayıtlı ödev/sınav. Tarih "YYYY-MM-DD", saat "HH:MM". */
export type Task = {
  id: number;
  kind: TaskKind;
  title: string;
  courseName: string | null;
  dueDate: string;
  dueTime: string;
  done: boolean;
};

export type TaskDraft = {
  kind: TaskKind;
  title: string;
  courseName?: string;
  dueDate: string;
  dueTime: string;
};

type TaskRow = {
  id: number;
  kind: TaskKind;
  title: string;
  course_name: string | null;
  due_date: string;
  due_time: string;
  done: number;
};

const TASK_COLUMNS = 'id, kind, title, course_name, due_date, due_time, done';

function rowToTask(row: TaskRow): Task {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    courseName: row.course_name,
    dueDate: row.due_date,
    dueTime: row.due_time,
    done: row.done === 1,
  };
}

/** Tüm ödev/sınavları tarihe ve saate göre sıralı getirir. */
export async function listTasks(db: SQLiteDatabase): Promise<Task[]> {
  const rows = await db.getAllAsync<TaskRow>(
    `SELECT ${TASK_COLUMNS} FROM tasks ORDER BY due_date ASC, due_time ASC`
  );
  return rows.map(rowToTask);
}

export async function createTask(db: SQLiteDatabase, draft: TaskDraft): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO tasks (kind, title, course_name, due_date, due_time) VALUES (?, ?, ?, ?, ?)`,
    draft.kind,
    draft.title.trim(),
    draft.courseName?.trim() ? draft.courseName.trim() : null,
    draft.dueDate,
    draft.dueTime
  );
  return Number(result.lastInsertRowId);
}

export async function updateTask(db: SQLiteDatabase, id: number, draft: TaskDraft): Promise<void> {
  await db.runAsync(
    `UPDATE tasks SET kind = ?, title = ?, course_name = ?, due_date = ?, due_time = ? WHERE id = ?`,
    draft.kind,
    draft.title.trim(),
    draft.courseName?.trim() ? draft.courseName.trim() : null,
    draft.dueDate,
    draft.dueTime,
    id
  );
}

export async function setTaskDone(db: SQLiteDatabase, id: number, done: boolean): Promise<void> {
  await db.runAsync(`UPDATE tasks SET done = ? WHERE id = ?`, done ? 1 : 0, id);
}

export async function deleteTask(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync(`DELETE FROM tasks WHERE id = ?`, id);
}
