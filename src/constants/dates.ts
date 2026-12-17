/**
 * Türkçe tarih sabitleri ve yardımcıları.
 *
 * NOT: Hermes motorunda Intl desteği sınırlı olabileceği için
 * ay/gün adları sabit dizilerle tanımlanmıştır.
 *
 * Gün indeksleme kuralı: 0 = Pazartesi ... 6 = Pazar.
 * (JS Date.getDay(): 0 = Pazar ... 6 = Cumartesi olduğu için
 *  dönüştürme yapılması gerekir.)
 */

export const WEEK_DAYS_TR = [
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
  'Pazar',
] as const;

export const DAYS_SHORT_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const;

export const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const;

/** Bir tarihin haftalık gün indeksi (0 = Pazartesi). */
export function dayIndexOf(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/** Bugünün haftalık gün indeksi (0 = Pazartesi). */
export function todayDayIndex(): number {
  return dayIndexOf(new Date());
}

/** "4 Kasım 2026, Çarşamba" biçiminde tarih metni. */
export function formatDateText(date: Date): string {
  return `${date.getDate()} ${MONTHS_TR[date.getMonth()]} ${date.getFullYear()}, ${
    WEEK_DAYS_TR[dayIndexOf(date)]
  }`;
}
