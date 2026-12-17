import type { CourseDraft } from '@/db/courses';
import type { TaskDraft } from '@/db/tasks';
import { MONTHS_TR, WEEK_DAYS_TR } from '@/constants/dates';
import type { Proposal } from '@/lib/ai';
import { fromDateKey } from '@/lib/calendar';
import { timeToMinutes } from '@/lib/time';

/**
 * Yapay zekânın önerdiği kaydı DOĞRULAR. Model hatalı/eksik alan üretse bile
 * uygulama sessizce kayıt oluşturmaz; geçersizse kullanıcıya açıklama gösterilir.
 */

export type ValidProposal =
  | { ok: true; kind: 'course'; draft: CourseDraft; summary: string }
  | { ok: true; kind: 'task'; draft: TaskDraft; summary: string }
  | { ok: false; message: string };

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(key: string | null): key is string {
  if (!key || !DATE_RE.test(key)) return false;
  const date = fromDateKey(key);
  const [y, m, d] = key.split('-').map(Number);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

function dateText(key: string): string {
  const date = fromDateKey(key);
  return `${date.getDate()} ${MONTHS_TR[date.getMonth()]} ${date.getFullYear()}, ${
    WEEK_DAYS_TR[(date.getDay() + 6) % 7]
  }`;
}

export function validateProposal(proposal: Proposal): ValidProposal {
  const title = proposal.title?.trim();
  if (!title) return { ok: false, message: 'Kaydın adı anlaşılamadı. Lütfen tekrar yaz.' };

  if (proposal.type === 'course') {
    const { day, startTime, endTime } = proposal;
    if (day === null || !Number.isInteger(day) || day < 0 || day > 6) {
      return { ok: false, message: 'Dersin hangi gün olduğu anlaşılamadı.' };
    }
    if (!startTime || !endTime || !TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
      return { ok: false, message: 'Dersin başlangıç ve bitiş saati gerekli.' };
    }
    if (timeToMinutes(startTime) >= timeToMinutes(endTime)) {
      return { ok: false, message: 'Bitiş saati başlangıç saatinden sonra olmalı.' };
    }
    return {
      ok: true,
      kind: 'course',
      draft: { name: title, day, startTime, endTime, classroom: proposal.classroom ?? undefined },
      summary: `📚 Ders: ${title}\n${WEEK_DAYS_TR[day]}, ${startTime}–${endTime}${
        proposal.classroom ? `\n📍 ${proposal.classroom}` : ''
      }`,
    };
  }

  if (proposal.type === 'assignment' || proposal.type === 'exam') {
    if (!validDate(proposal.date)) return { ok: false, message: 'Tarih anlaşılamadı. Lütfen tarihi belirt.' };
    if (!proposal.time || !TIME_RE.test(proposal.time)) {
      return { ok: false, message: 'Saat anlaşılamadı. Lütfen saati belirt.' };
    }
    const isExam = proposal.type === 'exam';
    return {
      ok: true,
      kind: 'task',
      draft: {
        kind: proposal.type,
        title,
        courseName: proposal.courseName ?? undefined,
        dueDate: proposal.date,
        dueTime: proposal.time,
      },
      summary: `${isExam ? '🎓 Sınav' : '📝 Ödev'}: ${title}${
        proposal.courseName ? `\nDers: ${proposal.courseName}` : ''
      }\n${dateText(proposal.date)}, ${proposal.time}`,
    };
  }

  return { ok: false, message: 'Kayıt türü anlaşılamadı.' };
}
