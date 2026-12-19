import type { Category, TransactionType } from '../types/budget';

const INCOME_DEFAULT_CATEGORY_SUFFIXES = [
  'cat_salary',
  'cat_freelance',
  'cat_business',
  'cat_other_income',
];

const INCOME_CATEGORY_NAMES = new Set([
  'зарплата',
  'lương',
  'salary',
  'фриланс',
  'freelance',
  'бизнес',
  'kinh doanh',
  'business',
  'инвестиции',
  'đầu tư',
  'investments',
  'доход от аренды',
  'аренда (доход)',
  'cho thuê',
  'rental income',
  'прочие поступления',
  'thu nhập khác',
  'other income',
]);

export function isIncomeCategory(
  category: Pick<Category, 'id' | 'nameRu' | 'nameVi' | 'nameEn'>
): boolean {
  if (INCOME_DEFAULT_CATEGORY_SUFFIXES.some((suffix) => category.id.endsWith(suffix))) {
    return true;
  }
  return [category.nameRu, category.nameVi, category.nameEn].some((name) =>
    INCOME_CATEGORY_NAMES.has(name.trim().toLowerCase())
  );
}

export function isCategoryForTransactionType(
  category: Pick<Category, 'id' | 'nameRu' | 'nameVi' | 'nameEn'>,
  transactionType: TransactionType
): boolean {
  if (transactionType === 'transfer') return false;
  return transactionType === 'income'
    ? isIncomeCategory(category)
    : !isIncomeCategory(category);
}
