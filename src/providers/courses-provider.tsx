import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';

import {
  createCourse,
  deleteCourse,
  findConflictingCourses,
  listCourses,
  updateCourse,
  type Course,
  type CourseDraft,
} from '@/db/courses';

/**
 * Ders verisini uygulama genelinde paylaşımlı tutan sağlayıcı.
 * Ders Programı, Ana Sayfa ve (ileride) YZ Asistan doğal dil kaydı
 * aynı veriyi bu sağlayıcı üzerinden okur/yazar; böylece bir ekranda
 * yapılan değişiklik diğer ekranlarda da anında görünür.
 */

type CoursesContextValue = {
  courses: Course[];
  loading: boolean;
  error: string | null;
  addCourse: (draft: CourseDraft) => Promise<void>;
  editCourse: (id: number, draft: CourseDraft) => Promise<void>;
  removeCourse: (id: number) => Promise<void>;
  conflictsFor: (draft: CourseDraft, excludeId?: number) => Promise<Course[]>;
};

const CoursesContext = createContext<CoursesContextValue | null>(null);

export function CoursesProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  /**
   * SQLite (harici sistem) okuması: durum güncellemeleri yalnızca
   * asenkron geri çağırımlar içinde yapılır. reloadToken her
   * değişiklikten sonra artırılarak listenin yeniden çekilmesini sağlar.
   */
  useEffect(() => {
    let active = true;
    listCourses(db)
      .then((rows) => {
        if (active) {
          setCourses(rows);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError('Dersler yüklenirken bir sorun oluştu.');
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

  const addCourse = useCallback(
    async (draft: CourseDraft) => {
      await createCourse(db, draft);
      reload();
    },
    [db, reload]
  );

  const editCourse = useCallback(
    async (id: number, draft: CourseDraft) => {
      await updateCourse(db, id, draft);
      reload();
    },
    [db, reload]
  );

  const removeCourse = useCallback(
    async (id: number) => {
      await deleteCourse(db, id);
      reload();
    },
    [db, reload]
  );

  const conflictsFor = useCallback(
    (draft: CourseDraft, excludeId?: number) => findConflictingCourses(db, draft, excludeId),
    [db]
  );

  return (
    <CoursesContext.Provider
      value={{ courses, loading, error, addCourse, editCourse, removeCourse, conflictsFor }}
    >
      {children}
    </CoursesContext.Provider>
  );
}

export function useCourses(): CoursesContextValue {
  const context = useContext(CoursesContext);
  if (!context) {
    throw new Error('useCourses yalnızca CoursesProvider içinde kullanılabilir.');
  }
  return context;
}
