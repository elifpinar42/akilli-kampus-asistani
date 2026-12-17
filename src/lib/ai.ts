import { FunctionsHttpError } from '@supabase/supabase-js';

import type { Course } from '@/db/courses';
import type { Task } from '@/db/tasks';
import { WEEK_DAYS_TR, formatDateText } from '@/constants/dates';
import { supabase } from '@/lib/supabase';

/**
 * Yapay zekâ istemcisi: yalnızca Supabase Edge Function'ını ("ai") çağırır.
 * Gemini anahtarı uygulamada YOKTUR; limitler sunucuda uygulanır.
 */

export type AiKind = 'chat' | 'pdf' | 'photo';

export type ChatMessage = { role: 'user' | 'model'; text: string };

/** Yapay zekânın önerdiği kayıt. Kullanıcı onaylamadan kaydedilmez. */
export type Proposal = {
  type: 'course' | 'assignment' | 'exam';
  title: string;
  courseName: string | null;
  date: string | null;
  time: string | null;
  day: number | null;
  startTime: string | null;
  endTime: string | null;
  classroom: string | null;
};

export type AiResult = {
  reply: string;
  proposal: Proposal | null;
  usage: { used: number; limit: number } | null;
};

export class AiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

/** Yapay zekâya gönderilen kısa program özeti (kişisel veri minimumda tutulur). */
export function buildContext(courses: Course[], tasks: Task[]): string {
  const lines: string[] = [];
  for (const course of courses.slice(0, 40)) {
    lines.push(`Ders: ${course.name}, ${WEEK_DAYS_TR[course.day]} ${course.startTime}-${course.endTime}`);
  }
  for (const task of tasks.filter((t) => !t.done).slice(0, 40)) {
    lines.push(
      `${task.kind === 'exam' ? 'Sınav' : 'Ödev'}: ${task.title}${task.courseName ? ` (${task.courseName})` : ''}, ${task.dueDate} ${task.dueTime}`
    );
  }
  return lines.join('\n');
}

export function nowText(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${formatDateText(now)} saat ${pad(now.getHours())}:${pad(now.getMinutes())} (${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())})`;
}

/** Sunucu hatasını Türkçe, anlaşılır AiError'a çevirir. */
async function toAiError(error: unknown): Promise<AiError> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = await error.context.json();
      if (body?.error?.message) {
        return new AiError(body.error.code ?? 'error', body.error.message);
      }
    } catch {
      // Gövde okunamazsa genel mesaja düş.
    }
  }
  return new AiError('network', 'Sunucuya ulaşılamadı. İnternetini kontrol edip tekrar dene.');
}

export async function askAi(params: {
  kind: AiKind;
  messages: ChatMessage[];
  context?: string;
  file?: { mimeType: string; base64: string };
}): Promise<AiResult> {
  if (!supabase) {
    throw new AiError('not_configured', 'Yapay zekâ sunucusu henüz ayarlanmadı.');
  }
  const { data, error } = await supabase.functions.invoke('ai', {
    body: { ...params, now: nowText() },
  });
  if (error) throw await toAiError(error);
  if (!data || typeof data.reply !== 'string') {
    throw new AiError('bad_response', 'Beklenmeyen bir yanıt alındı. Tekrar dene.');
  }
  return {
    reply: data.reply,
    proposal: data.proposal ?? null,
    usage: data.usage ?? null,
  };
}
