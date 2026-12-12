import type { Currency, Language } from '../types/budget';

const LOCALE_MAP: Record<Language, string> = {
  ru: 'ru-RU',
  vi: 'vi-VN',
  en: 'en-US',
};

export const CURRENCY_META: Record<
  Currency,
  { code: Currency; symbol: string; decimals: number }
> = {
  VND: { code: 'VND', symbol: '₫', decimals: 0 },
  RUB: { code: 'RUB', symbol: '₽', decimals: 2 },
  USD: { code: 'USD', symbol: '$', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', decimals: 2 },
};

/**
 * Scale factor to perform exact integer arithmetic without IEEE-754 float drift.
 */
function getScale(currency: Currency): number {
  return CURRENCY_META[currency].decimals === 0 ? 1 : 100;
}

export function toMinorUnits(amount: number, currency: Currency): number {
  const scale = getScale(currency);
  return Math.round(amount * scale);
}

export function fromMinorUnits(minor: number, currency: Currency): number {
  const scale = getScale(currency);
  return minor / scale;
}

export function sumExactAmounts(amounts: number[], currency: Currency): number {
  const scale = getScale(currency);
  let totalMinor = 0;
  for (const amount of amounts) {
    totalMinor += Math.round(amount * scale);
  }
  return totalMinor / scale;
}

/**
 * Parse user input string into a validated positive number respecting currency precision.
 * VND enforces integer units; other currencies round to 2 decimals.
 */
export function parseMoneyInput(raw: string, currency: Currency): number | null {
  const normalized = raw.trim().replace(/\s+/g, '').replace(/,/g, '.');
  if (!normalized || !/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  if (currency === 'VND') {
    if (!Number.isInteger(value)) {
      return Math.round(value);
    }
    return value;
  }
  return Math.round(value * 100) / 100;
}

export function formatMoney(
  amount: number,
  currency: Currency,
  language: Language
): string {
  const locale = LOCALE_MAP[language];
  const meta = CURRENCY_META[currency];
  const hasDecimals = meta.decimals > 0 && Math.round(amount * 100) % 100 !== 0;

  const formattedNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits: meta.decimals === 0 ? 0 : hasDecimals ? 2 : 0,
    maximumFractionDigits: meta.decimals,
  }).format(amount);

  if (currency === 'VND') {
    return `${formattedNumber} VND`;
  }
  return `${formattedNumber} ${meta.symbol}`;
}

export function formatCompactMoney(
  amount: number,
  currency: Currency,
  language: Language
): string {
  const locale = LOCALE_MAP[language];
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(amount);
}
