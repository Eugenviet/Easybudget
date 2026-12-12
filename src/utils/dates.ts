import type { Language, PeriodPreset } from '../types/budget';

const LOCALE_MAP: Record<Language, string> = {
  ru: 'ru-RU',
  vi: 'vi-VN',
  en: 'en-US',
};

export function toLocalISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayISO(): string {
  return toLocalISODate(new Date());
}

export function addDaysISO(iso: string, deltaDays: number): string {
  const dt = parseLocalISODate(iso);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalISODate(dt);
}

export interface DateRange {
  from: string;
  to: string;
}

export function getDateRangeForPreset(
  preset: PeriodPreset,
  customRange?: DateRange
): DateRange {
  const today = new Date();
  const todayISO = toLocalISODate(today);

  switch (preset) {
    case 'today':
      return { from: todayISO, to: todayISO };

    case 'yesterday': {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const yISO = toLocalISODate(y);
      return { from: yISO, to: yISO };
    }

    case 'last7days': {
      const start = new Date(today);
      start.setDate(start.getDate() - 6);
      return { from: toLocalISODate(start), to: todayISO };
    }

    case 'thisWeek': {
      // Monday-start week
      const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const monday = new Date(today);
      monday.setDate(today.getDate() - diffToMonday);
      return { from: toLocalISODate(monday), to: todayISO };
    }

    case 'thisMonth': {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: toLocalISODate(firstDay), to: todayISO };
    }

    case 'prevMonth': {
      const firstDayPrev = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDayPrev = new Date(today.getFullYear(), today.getMonth(), 0);
      return {
        from: toLocalISODate(firstDayPrev),
        to: toLocalISODate(lastDayPrev),
      };
    }

    case 'custom': {
      if (customRange && customRange.from && customRange.to) {
        return customRange.from <= customRange.to
          ? customRange
          : { from: customRange.to, to: customRange.from };
      }
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: toLocalISODate(firstDay), to: todayISO };
    }
  }
}

export function enumerateDatesInRange(from: string, to: string, maxDays = 90): string[] {
  const start = parseLocalISODate(from);
  const end = parseLocalISODate(to);
  if (start > end) return [];

  const result: string[] = [];
  const cursor = new Date(start);
  let count = 0;
  while (cursor <= end && count < maxDays) {
    result.push(toLocalISODate(cursor));
    cursor.setDate(cursor.getDate() + 1);
    count += 1;
  }
  return result;
}

export function formatDisplayDate(iso: string, language: Language): string {
  if (!iso) return '';
  const dt = parseLocalISODate(iso);
  return new Intl.DateTimeFormat(LOCALE_MAP[language], {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dt);
}

export function formatShortDayLabel(iso: string, language: Language): string {
  if (!iso) return '';
  const dt = parseLocalISODate(iso);
  return new Intl.DateTimeFormat(LOCALE_MAP[language], {
    day: '2-digit',
    month: '2-digit',
  }).format(dt);
}
