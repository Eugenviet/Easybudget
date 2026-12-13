import type { Category, Language, PaymentMethod } from '../types/budget';
import { en } from './locales/en';
import { ru } from './locales/ru';
import type { TranslationDictionary } from './types';
import { vi } from './locales/vi';

const DICTIONARIES: Record<Language, TranslationDictionary> = {
  ru,
  vi,
  en,
};

export function getDictionary(language: Language): TranslationDictionary {
  return DICTIONARIES[language] ?? DICTIONARIES.ru;
}

/**
 * Resolve category name in the active language, falling back gracefully
 * to the first non-empty primary name if a custom translation is omitted.
 */
export function resolveCategoryName(
  category: Category | undefined,
  language: Language
): string {
  if (!category) {
    return getDictionary(language).common.unknownCategory;
  }
  const preferred =
    language === 'ru'
      ? category.nameRu
      : language === 'vi'
        ? category.nameVi
        : category.nameEn;

  if (preferred && preferred.trim()) {
    return preferred.trim();
  }
  return (
    category.nameRu.trim() ||
    category.nameVi.trim() ||
    category.nameEn.trim() ||
    getDictionary(language).common.unknownCategory
  );
}

export function resolvePaymentMethodName(
  method: PaymentMethod | undefined,
  language: Language
): string {
  if (!method) {
    return getDictionary(language).common.unknownPaymentMethod;
  }
  if (method.i18nKey === 'cash') {
    return getDictionary(language).common.cashDefaultName;
  }
  if (
    method.i18nKey === 'bank' ||
    (method.type === 'bank' && method.name.trim().toUpperCase() === 'BIDV')
  ) {
    return getDictionary(language).common.bankDefaultName;
  }
  return method.name;
}
