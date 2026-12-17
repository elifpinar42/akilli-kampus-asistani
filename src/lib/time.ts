/**
 * "HH:MM" biçimindeki saat değerleriyle çalışmak için yardımcılar.
 * Sabit genişlikli biçim sayesinde dize karşılaştırmaları da
 * kronolojik sıralama sağlar ("09:30" < "10:15").
 */

/** "HH:MM" → dakika (örn. "09:30" → 570). */
export function timeToMinutes(time: string): number {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

/** Dakika → "HH:MM" (örn. 570 → "09:30"). */
export function minutesToTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${padTwo(hour)}:${padTwo(minute)}`;
}

function padTwo(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** İki zaman aralığının çakışıp çakışmadığını kontrol eder. */
export function rangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return timeToMinutes(startA) < timeToMinutes(endB) && timeToMinutes(startB) < timeToMinutes(endA);
}
