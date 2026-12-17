import type { SQLiteDatabase } from 'expo-sqlite';

/** PDF ders notu kaydı. Dosyanın kendisi cihazın belge klasöründe `storedName` adıyla durur. */
export type Note = {
  id: number;
  title: string;
  storedName: string;
  sizeBytes: number;
  /** Sayfa sayısı; PDF'ten okunamadıysa null. */
  pageCount: number | null;
  createdAt: string;
};

type NoteRow = {
  id: number;
  title: string;
  stored_name: string;
  size_bytes: number;
  page_count: number | null;
  created_at: string;
};

function rowToNote(row: NoteRow): Note {
  return {
    id: row.id,
    title: row.title,
    storedName: row.stored_name,
    sizeBytes: row.size_bytes,
    pageCount: row.page_count,
    createdAt: row.created_at,
  };
}

export async function listNotes(db: SQLiteDatabase): Promise<Note[]> {
  const rows = await db.getAllAsync<NoteRow>(
    'SELECT id, title, stored_name, size_bytes, page_count, created_at FROM notes ORDER BY id DESC'
  );
  return rows.map(rowToNote);
}

export async function createNote(
  db: SQLiteDatabase,
  note: { title: string; storedName: string; sizeBytes: number; pageCount: number | null }
): Promise<void> {
  await db.runAsync(
    'INSERT INTO notes (title, stored_name, size_bytes, page_count) VALUES (?, ?, ?, ?)',
    note.title.trim(),
    note.storedName,
    note.sizeBytes,
    note.pageCount
  );
}

export async function renameNote(db: SQLiteDatabase, id: number, title: string): Promise<void> {
  await db.runAsync('UPDATE notes SET title = ? WHERE id = ?', title.trim(), id);
}

export async function deleteNoteRow(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM notes WHERE id = ?', id);
}
