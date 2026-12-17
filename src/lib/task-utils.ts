import type { Task } from '@/db/tasks';
import { fromDateKey, toDateKey } from '@/lib/calendar';

/** Ödev/sınav için gösterilecek kalan süre etiketi ve durumu. */
export type DueInfo = {
  label: string;
  /** Süresi geçmiş (ve tamamlanmamış) mı? */
  overdue: boolean;
  /** Bugün veya yarın mı? (vurgu için) */
  soon: boolean;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** İki "YYYY-MM-DD" tarihi arasındaki gün farkı (b - a). */
function dayDiff(aKey: string, bKey: string): number {
  const a = fromDateKey(aKey).getTime();
  const b = fromDateKey(bKey).getTime();
  return Math.round((b - a) / MS_PER_DAY);
}

/** Bir kaydın son tarihine göre "Bugün", "3 gün kaldı", "2 gün geçti" gibi bilgi üretir. */
export function getDueInfo(task: Task, now: Date = new Date()): DueInfo {
  const todayKey = toDateKey(now);
  const diff = dayDiff(todayKey, task.dueDate);

  if (task.kind === 'assignment' && task.done) {
    return { label: 'Tamamlandı', overdue: false, soon: false };
  }

  if (diff < 0) {
    return { label: `${-diff} gün geçti`, overdue: true, soon: false };
  }
  if (diff === 0) {
    const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const passed = task.dueTime < nowTime;
    return passed
      ? { label: 'Saati geçti', overdue: true, soon: false }
      : { label: 'Bugün', overdue: false, soon: true };
  }
  if (diff === 1) {
    return { label: 'Yarın', overdue: false, soon: true };
  }
  return { label: `${diff} gün kaldı`, overdue: false, soon: false };
}

/** Yaklaşan (bugün ve sonrası) ve bitmemiş kayıtlar, en yakın tarih önce. */
export function upcomingTasks(tasks: Task[], kind: Task['kind'], now: Date = new Date()): Task[] {
  const todayKey = toDateKey(now);
  return tasks
    .filter((task) => task.kind === kind && task.dueDate >= todayKey && !(kind === 'assignment' && task.done))
    .sort((a, b) => (a.dueDate + a.dueTime).localeCompare(b.dueDate + b.dueTime));
}
