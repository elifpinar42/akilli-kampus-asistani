import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';

import {
  createTask,
  deleteTask,
  listTasks,
  setTaskDone,
  updateTask,
  type Task,
  type TaskDraft,
} from '@/db/tasks';

/**
 * Ödev ve sınav verisini uygulama genelinde paylaşımlı tutan sağlayıcı.
 * Ödev & Sınav, Ana Sayfa ve Takvim ekranları aynı veriyi buradan okur.
 */

type TasksContextValue = {
  tasks: Task[];
  loading: boolean;
  error: string | null;
  addTask: (draft: TaskDraft) => Promise<void>;
  editTask: (id: number, draft: TaskDraft) => Promise<void>;
  toggleDone: (id: number, done: boolean) => Promise<void>;
  removeTask: (id: number) => Promise<void>;
};

const TasksContext = createContext<TasksContextValue | null>(null);

export function TasksProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    listTasks(db)
      .then((rows) => {
        if (active) {
          setTasks(rows);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError('Ödev ve sınavlar yüklenirken bir sorun oluştu.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [db, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  const addTask = useCallback(
    async (draft: TaskDraft) => {
      await createTask(db, draft);
      reload();
    },
    [db, reload]
  );

  const editTask = useCallback(
    async (id: number, draft: TaskDraft) => {
      await updateTask(db, id, draft);
      reload();
    },
    [db, reload]
  );

  const toggleDone = useCallback(
    async (id: number, done: boolean) => {
      await setTaskDone(db, id, done);
      reload();
    },
    [db, reload]
  );

  const removeTask = useCallback(
    async (id: number) => {
      await deleteTask(db, id);
      reload();
    },
    [db, reload]
  );

  return (
    <TasksContext.Provider value={{ tasks, loading, error, addTask, editTask, toggleDone, removeTask }}>
      {children}
    </TasksContext.Provider>
  );
}

export function useTasks(): TasksContextValue {
  const context = useContext(TasksContext);
  if (!context) {
    throw new Error('useTasks yalnızca TasksProvider içinde kullanılabilir.');
  }
  return context;
}
