import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Check, CreditCard, FolderKanban } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { resolveCategoryName, resolvePaymentMethodName } from '../i18n';
import type { TranslationDictionary } from '../i18n/types';
import type { CreateExpenseInput } from '../services/budgetService';
import type {
  AppSection,
  Category,
  Currency,
  Language,
  PaymentMethod,
  TransactionType,
} from '../types/budget';
import { parseMoneyInput } from '../utils/money';

interface AddExpensePageProps {
  categories: Category[];
  paymentMethods: PaymentMethod[];
  primaryCurrency: Currency;
  todayISO: string;
  language: Language;
  dict: TranslationDictionary;
  onSaveExpense: (input: CreateExpenseInput) => Promise<boolean> | boolean | void;
  onNavigate: (section: AppSection) => void;
}

const INCOME_DEFAULT_CATEGORY_SUFFIXES = [
  'cat_salary',
  'cat_freelance',
  'cat_business',
  'cat_other_income',
];

function isDefaultIncomeCategory(categoryId: string): boolean {
  return INCOME_DEFAULT_CATEGORY_SUFFIXES.some((suffix) => categoryId.endsWith(suffix));
}

export function AddExpensePage({
  categories,
  paymentMethods,
  primaryCurrency,
  todayISO,
  language,
  dict,
  onSaveExpense,
  onNavigate,
}: AddExpensePageProps) {
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const [transactionType, setTransactionType] = useState<TransactionType>('expense');
  const [amountRaw, setAmountRaw] = useState('');
  const [date, setDate] = useState(todayISO);
  const [categoryId, setCategoryId] = useState(() => {
    const firstExpense = categories.find((c) => !isDefaultIncomeCategory(c.id));
    return (firstExpense ?? categories[0])?.id ?? '';
  });
  const [paymentMethodId, setPaymentMethodId] = useState(() => paymentMethods[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const orderedCategories = useMemo(() => {
    if (transactionType === 'income') {
      const incomeDefaults = categories.filter((c) => isDefaultIncomeCategory(c.id));
      const others = categories.filter((c) => !isDefaultIncomeCategory(c.id));
      return [...incomeDefaults, ...others];
    }
    const expenseDefaults = categories.filter((c) => !isDefaultIncomeCategory(c.id));
    const incomeDefaults = categories.filter((c) => isDefaultIncomeCategory(c.id));
    return [...expenseDefaults, ...incomeDefaults];
  }, [categories, transactionType]);

  // Keep valid defaults if active lists change
  useEffect(() => {
    if (orderedCategories.length > 0 && !orderedCategories.some((c) => c.id === categoryId)) {
      setCategoryId(orderedCategories[0].id);
    }
  }, [orderedCategories, categoryId]);

  useEffect(() => {
    if (paymentMethods.length > 0 && !paymentMethods.some((p) => p.id === paymentMethodId)) {
      setPaymentMethodId(paymentMethods[0].id);
    }
  }, [paymentMethods, paymentMethodId]);

  const handleTypeSwitch = (nextType: TransactionType) => {
    if (nextType === transactionType) return;
    setTransactionType(nextType);
    setError('');

    if (nextType === 'income' && !isDefaultIncomeCategory(categoryId)) {
      const firstIncomeCat = categories.find((c) => isDefaultIncomeCategory(c.id));
      if (firstIncomeCat) {
        setCategoryId(firstIncomeCat.id);
      }
    } else if (nextType === 'expense' && isDefaultIncomeCategory(categoryId)) {
      const firstExpenseCat = categories.find((c) => !isDefaultIncomeCategory(c.id));
      if (firstExpenseCat) {
        setCategoryId(firstExpenseCat.id);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    const parsed = parseMoneyInput(amountRaw, primaryCurrency);
    if (parsed === null) {
      setError(dict.expenseForm.errors.invalidAmount);
      amountInputRef.current?.focus();
      return;
    }
    if (!date) {
      setError(dict.expenseForm.errors.requiredDate);
      return;
    }
    if (!categoryId) {
      setError(dict.expenseForm.errors.requiredCategory);
      return;
    }
    if (!paymentMethodId) {
      setError(dict.expenseForm.errors.requiredPaymentMethod);
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = await onSaveExpense({
        type: transactionType,
        amount: parsed,
        transactionDate: date,
        categoryId,
        paymentMethodId,
        description,
      });

      if (ok !== false) {
        // Reset amount and description only after confirmed save
        setAmountRaw('');
        setDescription('');
        amountInputRef.current?.focus();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const quickPresets =
    primaryCurrency === 'VND'
      ? transactionType === 'income'
        ? [500000, 1000000, 5000000, 10000000]
        : [50000, 100000, 200000, 500000]
      : primaryCurrency === 'RUB'
        ? transactionType === 'income'
          ? [5000, 10000, 30000, 50000]
          : [500, 1000, 2000, 5000]
        : transactionType === 'income'
          ? [100, 250, 500, 1000]
          : [10, 25, 50, 100];

  const cannotSave = categories.length === 0 || paymentMethods.length === 0;
  const isIncome = transactionType === 'income';

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5">
        <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          {isIncome ? dict.expenseForm.addIncomeTitle : dict.expenseForm.addTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {isIncome ? dict.expenseForm.addIncomeSubtitle : dict.expenseForm.addSubtitle}
        </p>
      </div>

      {categories.length === 0 && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <span>{dict.expenseForm.noActiveCategories}</span>
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            <FolderKanban size={14} />
            {dict.nav.categories}
          </button>
        </div>
      )}

      {paymentMethods.length === 0 && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <span>{dict.expenseForm.noActivePaymentMethods}</span>
          <button
            type="button"
            onClick={() => onNavigate('paymentMethods')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            <CreditCard size={14} />
            {dict.nav.paymentMethods}
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"
      >
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {/* Operation Type Switcher */}
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-700">
            {dict.expenseForm.typeLabel}
          </label>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`min-h-[42px] rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                transactionType === 'expense'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dict.transactionTypes.expense}
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`min-h-[42px] rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                transactionType === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dict.transactionTypes.income}
            </button>
          </div>
        </div>

        {/* Amount + Date Row */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <label
              htmlFor="expense-amount"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              {dict.expenseForm.amountLabel} ({primaryCurrency}) *
            </label>
            <div className="relative">
              <input
                ref={amountInputRef}
                id="expense-amount"
                type="text"
                inputMode={primaryCurrency === 'VND' ? 'numeric' : 'decimal'}
                value={amountRaw}
                onChange={(e) => setAmountRaw(e.target.value)}
                placeholder={dict.expenseForm.amountPlaceholder}
                className="font-mono-tabular min-h-[54px] w-full rounded-xl border border-slate-200 bg-slate-50/50 pr-16 pl-4 text-2xl font-bold text-slate-900 outline-none transition-colors placeholder:text-slate-300 focus:border-emerald-600 focus:bg-white"
              />
              <span className="font-mono-tabular pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm font-semibold text-slate-400">
                {primaryCurrency}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {quickPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmountRaw(String(preset))}
                  className="font-mono-tabular min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100"
                >
                  {preset.toLocaleString(
                    language === 'ru' ? 'ru-RU' : language === 'vi' ? 'vi-VN' : 'en-US'
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="expense-date"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              {dict.expenseForm.dateLabel} *
            </label>
            <input
              id="expense-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[54px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-base text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:bg-white"
              required
            />
          </div>
        </div>

        {/* Category Grid Selector (Fast Touch Targets) */}
        <div>
          <label className="mb-2.5 block text-sm font-medium text-slate-700">
            {dict.expenseForm.categoryLabel} *
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {orderedCategories.map((cat) => {
              const isSelected = cat.id === categoryId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm transition-colors ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/60 font-semibold text-slate-900'
                      : 'border-slate-200 bg-white font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${cat.color}18` }}
                  >
                    <CategoryIcon icon={cat.icon} color={cat.color} size={16} />
                  </span>
                  <span className="truncate">{resolveCategoryName(cat, language)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Payment Method Selector */}
        <div>
          <label className="mb-2.5 block text-sm font-medium text-slate-700">
            {dict.expenseForm.paymentMethodLabel} *
          </label>
          <div className="flex flex-wrap gap-2">
            {paymentMethods.map((pm) => {
              const isSelected = pm.id === paymentMethodId;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethodId(pm.id)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-sm transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 font-semibold text-white'
                      : 'border-slate-200 bg-white font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {isSelected && <Check size={15} />}
                  <span>{resolvePaymentMethodName(pm, language)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Description */}
        <div>
          <label
            htmlFor="expense-description"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            {dict.expenseForm.descriptionLabel}{' '}
            <span className="font-normal text-slate-400">({dict.common.optional})</span>
          </label>
          <input
            id="expense-description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              isIncome
                ? dict.expenseForm.incomeDescriptionPlaceholder
                : dict.expenseForm.descriptionPlaceholder
            }
            className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white"
          />
        </div>

        {/* Submit Button */}
        <div className="pt-1">
          <button
            type="submit"
            disabled={cannotSave || isSubmitting}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Check size={18} />
            <span>
              {isSubmitting
                ? dict.common.saving
                : isIncome
                  ? dict.expenseForm.saveIncomeButton
                  : dict.expenseForm.saveButton}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
