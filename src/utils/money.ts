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

/**
 * Multiply a valid positive numeric input string by 1000 (for quick "+000" entry).
 * Returns null if the input is empty, invalid, non-positive, or exceeds safe formatting bounds.
 */
export function multiplyMoneyInputByThousand(raw: string): string | null {
  const normalized = raw.trim().replace(/\s+/g, '').replace(/,/g, '.');
  if (!normalized || !/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  const multiplied = Number((value * 1000).toFixed(6));
  if (!Number.isFinite(multiplied) || multiplied > 1e15) {
    return null;
  }
  return String(multiplied);
}

/**
 * Keep only digits and at most one decimal separator ('.' or ',').
 */
export function normalizeMoneyInput(raw: string): string {
  const compact = raw.replace(/\s+/g, '');
  let result = '';
  let hasDecimal = false;
  for (const ch of compact) {
    if (ch >= '0' && ch <= '9') {
      result += ch;
    } else if ((ch === '.' || ch === ',') && !hasDecimal) {
      hasDecimal = true;
      result += ch;
    }
  }
  return result;
}

/**
 * Format a numeric input string with spaces as thousand separators while preserving decimals.
 */
export function formatMoneyInput(raw: string): string {
  const normalized = normalizeMoneyInput(raw);
  if (!normalized) return '';

  const sepIndex = normalized.search(/[.,]/);
  const integerPart = sepIndex === -1 ? normalized : normalized.slice(0, sepIndex);
  const decimalPart = sepIndex === -1 ? '' : normalized.slice(sepIndex);

  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return formattedInteger + decimalPart;
}

function findMoneyCursorPosition(formatted: string, keptCharsBeforeCursor: number): number {
  if (keptCharsBeforeCursor <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (formatted[i] !== ' ') {
      seen++;
      if (seen === keptCharsBeforeCursor) {
        return i + 1;
      }
    }
  }
  return formatted.length;
}

/**
 * Format an updated money input value and compute the cursor index matching the kept characters.
 */
export function formatMoneyInputWithCursor(
  rawNext: string,
  selectionStart: number | null
): { value: string; cursor: number } {
  const formatted = formatMoneyInput(rawNext);
  const pos = selectionStart ?? rawNext.length;
  const keptBefore = normalizeMoneyInput(rawNext.slice(0, pos)).length;
  return {
    value: formatted,
    cursor: findMoneyCursorPosition(formatted, keptBefore),
  };
}

/**
 * When Backspace or Delete hits a formatting space, remove the adjacent digit instead
 * so deleting across thousand separators feels natural and never stalls.
 */
export function handleMoneySpaceKeyDeletion(
  currentFormatted: string,
  key: string,
  selectionStart: number | null,
  selectionEnd: number | null
): { value: string; cursor: number } | null {
  if (selectionStart === null || selectionEnd === null || selectionStart !== selectionEnd) {
    return null;
  }
  if (key === 'Backspace' && selectionStart > 0 && currentFormatted[selectionStart - 1] === ' ') {
    const removeAt = selectionStart - 2;
    if (removeAt < 0) return null;
    const rawEdited =
      currentFormatted.slice(0, removeAt) + currentFormatted.slice(removeAt + 1);
    return formatMoneyInputWithCursor(rawEdited, removeAt);
  }
  if (
    key === 'Delete' &&
    selectionStart < currentFormatted.length &&
    currentFormatted[selectionStart] === ' '
  ) {
    const removeAt = selectionStart + 1;
    if (removeAt >= currentFormatted.length) return null;
    const rawEdited =
      currentFormatted.slice(0, removeAt) + currentFormatted.slice(removeAt + 1);
    return formatMoneyInputWithCursor(rawEdited, selectionStart);
  }
  return null;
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
