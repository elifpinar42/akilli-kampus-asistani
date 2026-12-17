import { useEffect } from 'react';

import { configureNotificationHandler, rescheduleAll } from '@/lib/notifications';
import { useCourses } from '@/providers/courses-provider';
import { useSettings } from '@/providers/settings-provider';
import { useTasks } from '@/providers/tasks-provider';

configureNotificationHandler();

/**
 * Görünmeyen bileşen: ders, ödev/sınav veya ayarlar değiştiğinde yerel
 * bildirimleri güncel plana göre yeniden zamanlar. İzin yoksa hiçbir şey zamanlamaz.
 */
export function NotificationSync() {
  const { courses, loading: coursesLoading } = useCourses();
  const { tasks, loading: tasksLoading } = useTasks();
  const { settings, loaded } = useSettings();

  useEffect(() => {
    if (coursesLoading || tasksLoading || !loaded) return;
    rescheduleAll(courses, tasks, settings).catch(() => {
      // Bildirim hatası uygulamayı etkilemez.
    });
  }, [courses, tasks, settings, coursesLoading, tasksLoading, loaded]);

  return null;
}
