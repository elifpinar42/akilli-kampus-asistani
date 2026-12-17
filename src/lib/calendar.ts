/**
 * Takvim yardımcıları (saf fonksiyonlar, arayüzden bağımsız).
 *
 * Hafta Pazartesi ile başlar (gün indeksi: 0 = Pazartesi ... 6 = Pazar).
 */

import { dayIndexOf } from '@/constants/dates';

export type CalendarCell = {
  /** Hücrenin tarihi (yerel saat, gece yarısı). */
  date: Date;
  /** Hücre görüntülenen ayın içinde mi? (değilse önceki/sonraki ay günü) */
  inMonth: boolean;
};

/** İki tarih aynı takvim gününde mi? */
export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Verilen tarihin ayın ilk gününe indirilmiş kopyası. */
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** Bir ayı (ör. delta = 1 → sonraki ay) kaydırır; hep ayın 1'ini döndürür. */
export function addMonths(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}

function padTwo(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** Tarih → "YYYY-MM-DD" (yerel saat; dize karşılaştırması kronolojiktir). */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}`;
}

/** "YYYY-MM-DD" → yerel saatte gece yarısı Date. */
export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** Tarihe gün ekler/çıkarır (ay ve yıl taşmaları otomatik düzelir). */
export function addDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

/** Ay ekler; hedef ayda o gün yoksa ayın son gününe sabitler (31 Oca + 1 ay → 28/29 Şub). */
export function addMonthsClamped(date: Date, delta: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
}

/**
 * Ay görünümü için hücre listesi üretir.
 * Her zaman 6 hafta x 7 gün = 42 hücre döner; böylece ay değişince
 * ızgara yüksekliği zıplamaz.
 */
export function buildMonthGrid(monthDate: Date): CalendarCell[] {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const first = new Date(year, month, 1);
  // Izgaranın ilk hücresi: ayın 1'inin bulunduğu haftanın Pazartesi'si.
  const offset = dayIndexOf(first);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const date = new Date(year, month, 1 - offset + i);
    cells.push({ date, inMonth: date.getMonth() === month });
  }
  return cells;
}
