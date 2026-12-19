import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CreditCard,
  FolderKanban,
} from 'lucide-react';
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
  SubscriptionStatusInfo,
  TransactionType,
} from '../types/budget';
import { isCategoryForTransactionType } from '../utils/categoryType';
import {
  formatMoneyInput,
  formatMoneyInputWithCursor,
  handleMoneySpaceKeyDeletion,
  multiplyMoneyInputByThousand,
  parseMoneyInput,
} from '../utils/money';

interface AddExpensePageProps {
  initialType?: TransactionType;
  categories: Category[];
  paymentMethods: PaymentMethod[];
  primaryCurrency: Currency;
  todayISO: string;
  language: Language;
  subscriptionStatus?: SubscriptionStatusInfo | null;
  dict: TranslationDictionary;
  onSaveExpense: (input: CreateExpenseInput) => Promise<boolean> | boolean | void;
  onNavigate: (section: AppSection) => void;
}

function findOtherPaymentMethodId(
  paymentMethods: PaymentMethod[],
  excludedId: string
): string {
  const other = paymentMethods.find((p) => p.id !== excludedId);
  return other?.id ?? '';
}

export function AddExpensePage({
  initialType = 'expense',
  categories,
  paymentMethods,
  primaryCurrency,
  todayISO,
  language,
  subscriptionStatus,
  dict,
  onSaveExpense,
  onNavigate,
}: AddExpensePageProps) {
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const nextCursorRef = useRef<number | null>(null);

  const [transactionType, setTransactionType] = useState<TransactionType>(initialType);
  const [amountRaw, setAmountRaw] = useState('');
  const [date, setDate] = useState(todayISO);
  const [categoryId, setCategoryId] = useState(() => {
    const firstMatch = categories.find((c) => isCategoryForTransactionType(c, initialType));
    return firstMatch?.id ?? '';
  });
  const [paymentMethodId, setPaymentMethodId] = useState(() => paymentMethods[0]?.id ?? '');
  const [toPaymentMethodId, setToPaymentMethodId] = useState(() => {
    const firstId = paymentMethods[0]?.id ?? '';
    return findOtherPaymentMethodId(paymentMethods, firstId);
  });
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setTransactionType(initialType);
    setError('');
  }, [initialType]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => isCategoryForTransactionType(c, transactionType)),
    [categories, transactionType]
  );

  // Keep valid defaults if active lists or type selection change
  useEffect(() => {
    if (transactionType === 'transfer') return;
    if (filteredCategories.length === 0) {
      if (categoryId !== '') {
        setCategoryId('');
      }
      return;
    }
    if (!filteredCategories.some((c) => c.id === categoryId)) {
      setCategoryId(filteredCategories[0].id);
    }
  }, [filteredCategories, categoryId, transactionType]);

  useEffect(() => {
    if (paymentMethods.length === 0) {
      if (paymentMethodId !== '') setPaymentMethodId('');
      if (toPaymentMethodId !== '') setToPaymentMethodId('');
      return;
    }

    let nextFrom = paymentMethodId;
    if (!paymentMethods.some((p) => p.id === nextFrom)) {
      nextFrom = paymentMethods[0].id;
      setPaymentMethodId(nextFrom);
    }

    if (
      !toPaymentMethodId ||
      toPaymentMethodId === nextFrom ||
      !paymentMethods.some((p) => p.id === toPaymentMethodId)
    ) {
      setToPaymentMethodId(findOtherPaymentMethodId(paymentMethods, nextFrom));
    }
  }, [paymentMethods, paymentMethodId, toPaymentMethodId]);

  const handleTypeSwitch = (nextType: TransactionType) => {
    if (nextType === transactionType) return;
    setTransactionType(nextType);
    setError('');

    if (nextType === 'transfer') {
      if (paymentMethods.length >= 2) {
        const fromId = paymentMethodId || paymentMethods[0].id;
        if (!toPaymentMethodId || toPaymentMethodId === fromId) {
          setToPaymentMethodId(findOtherPaymentMethodId(paymentMethods, fromId));
        }
      }
      return;
    }

    const nextCategories = categories.filter((c) => isCategoryForTransactionType(c, nextType));
    if (!nextCategories.some((c) => c.id === categoryId)) {
      setCategoryId(nextCategories[0]?.id ?? '');
    }
  };

  const handleTransferFromSelect = (nextFromId: string) => {
    setError('');
    if (nextFromId === toPaymentMethodId) {
      const previousFrom = paymentMethodId;
      setPaymentMethodId(nextFromId);
      setToPaymentMethodId(
        previousFrom && previousFrom !== nextFromId
          ? previousFrom
          : findOtherPaymentMethodId(paymentMethods, nextFromId)
      );
      return;
    }
    setPaymentMethodId(nextFromId);
  };

  const handleTransferToSelect = (nextToId: string) => {
    if (nextToId === paymentMethodId) return;
    setError('');
    setToPaymentMethodId(nextToId);
  };

  const handleSwapTransferAccounts = () => {
    if (!paymentMethodId || !toPaymentMethodId || paymentMethodId === toPaymentMethodId) return;
    setError('');
    const prevFrom = paymentMethodId;
    setPaymentMethodId(toPaymentMethodId);
    setToPaymentMethodId(prevFrom);
  };

  useLayoutEffect(() => {
    const input = amountInputRef.current;
    const cursor = nextCursorRef.current;
    if (cursor !== null && input && document.activeElement === input) {
      input.setSelectionRange(cursor, cursor);
    }
    nextCursorRef.current = null;
  }, [amountRaw]);

  const handleAmountChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { value, cursor } = formatMoneyInputWithCursor(
      e.target.value,
      e.target.selectionStart
    );
    nextCursorRef.current = cursor;
    setAmountRaw(value);
  };

  const handleAmountKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const result = handleMoneySpaceKeyDeletion(
      amountRaw,
      e.key,
      e.currentTarget.selectionStart,
      e.currentTarget.selectionEnd
    );
    if (result) {
      e.preventDefault();
      nextCursorRef.current = result.cursor;
      setAmountRaw(result.value);
    }
  };

  const handleAppendThreeZeros = () => {
    const next = multiplyMoneyInputByThousand(amountRaw);
    if (next === null) return;
    const formatted = formatMoneyInput(next);
    nextCursorRef.current = formatted.length;
    setAmountRaw(formatted);
    amountInputRef.current?.focus();
  };

  const isFreeLimitReached = Boolean(
    subscriptionStatus && !subscriptionStatus.canCreateTransaction
  );

  const isTransfer = transactionType === 'transfer';
  const isIncome = transactionType === 'income';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (isFreeLimitReached) {
      setError(dict.plan.limitReachedToast);
      return;
    }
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
    if (!paymentMethodId) {
      setError(dict.expenseForm.errors.requiredPaymentMethod);
      return;
    }

    if (isTransfer) {
      if (!toPaymentMethodId) {
        setError(dict.expenseForm.errors.requiredToPaymentMethod);
        return;
      }
      if (paymentMethodId === toPaymentMethodId) {
        setError(dict.expenseForm.errors.sameTransferAccounts);
        return;
      }
    } else if (!categoryId) {
      setError(dict.expenseForm.errors.requiredCategory);
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = await onSaveExpense({
        type: transactionType,
        amount: parsed,
        transactionDate: date,
        categoryId: isTransfer ? '' : categoryId,
        paymentMethodId,
        toPaymentMethodId: isTransfer ? toPaymentMethodId : undefined,
        description,
      });

      if (ok !== false) {
        // Reset amount and description only after confirmed save, then return to Operations list
        setAmountRaw('');
        setDescription('');
        onNavigate('history');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const cannotSave = isTransfer
    ? paymentMethods.length < 2 ||
      !paymentMethodId ||
      !toPaymentMethodId ||
      paymentMethodId === toPaymentMethodId ||
      isFreeLimitReached
    : filteredCategories.length === 0 || paymentMethods.length === 0 || isFreeLimitReached;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {isTransfer
              ? dict.expenseForm.addTransferTitle
              : isIncome
                ? dict.expenseForm.addIncomeTitle
                : dict.expenseForm.addTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {isTransfer
              ? dict.expenseForm.addTransferSubtitle
              : isIncome
                ? dict.expenseForm.addIncomeSubtitle
                : dict.expenseForm.addSubtitle}
          </p>
        </div>

        {subscriptionStatus && !subscriptionStatus.isPaidActive && (
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              isFreeLimitReached
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <span>{dict.plan.freeName}</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-tabular">
              {subscriptionStatus.usedThisMonth} / {subscriptionStatus.monthlyLimit ?? 30}
            </span>
          </div>
        )}
      </div>

      {isFreeLimitReached && (
        <div
          role="alert"
          className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-700" />
            <div className="space-y-1.5">
              <div className="font-semibold">{dict.plan.limitReachedTitle}</div>
              <p className="text-xs leading-relaxed text-amber-900">
                {dict.plan.limitReachedDescription}
              </p>
              <p className="text-xs font-medium text-amber-900">
                {dict.plan.limitReachedResetNote} {dict.plan.limitReachedContactAdmin}
              </p>
            </div>
          </div>
        </div>
      )}

      {!isTransfer && filteredCategories.length === 0 && (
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

      {((!isTransfer && paymentMethods.length === 0) ||
        (isTransfer && paymentMethods.length < 2)) && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <span>
            {isTransfer
              ? dict.expenseForm.needTwoAccounts
              : dict.expenseForm.noActivePaymentMethods}
          </span>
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
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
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
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`min-h-[42px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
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
              className={`min-h-[42px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                transactionType === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dict.transactionTypes.income}
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('transfer')}
              className={`min-h-[42px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                transactionType === 'transfer'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dict.transactionTypes.transfer}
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
            <div className="flex items-stretch gap-2">
              <div className="relative min-w-0 flex-1">
                <input
                  ref={amountInputRef}
                  id="expense-amount"
                  type="text"
                  inputMode={primaryCurrency === 'VND' ? 'numeric' : 'decimal'}
                  value={amountRaw}
                  onChange={handleAmountChange}
                  onKeyDown={handleAmountKeyDown}
                  placeholder={dict.expenseForm.amountPlaceholder}
                  className="font-mono-tabular min-h-[54px] w-full rounded-xl border border-slate-200 bg-slate-50/50 pr-14 pl-4 text-2xl font-bold text-slate-900 outline-none transition-colors placeholder:text-slate-300 focus:border-emerald-600 focus:bg-white sm:pr-16"
                />
                <span className="font-mono-tabular pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm font-semibold text-slate-400 sm:right-4">
                  {primaryCurrency}
                </span>
              </div>
              <button
                type="button"
                onClick={handleAppendThreeZeros}
                aria-label="+000"
                className="font-mono-tabular min-h-[54px] shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 active:scale-[0.98]"
              >
                +000
              </button>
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

        {isTransfer ? (
          /* Transfer From / To Account Selectors */
          <div className="space-y-4">
            <div>
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <label className="text-sm font-medium text-slate-700">
                  {dict.expenseForm.transferFromLabel} *
                </label>
                {paymentMethods.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleSwapTransferAccounts}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    <ArrowLeftRight size={13} />
                    <span>{dict.expenseForm.transferSwapButton}</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {paymentMethods.map((pm) => {
                  const isSelected = pm.id === paymentMethodId;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => handleTransferFromSelect(pm.id)}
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

            <div>
              <label className="mb-2.5 block text-sm font-medium text-slate-700">
                {dict.expenseForm.transferToLabel} *
              </label>
              <div className="flex flex-wrap gap-2">
                {paymentMethods.map((pm) => {
                  const isSelected = pm.id === toPaymentMethodId;
                  const isSameAsFrom = pm.id === paymentMethodId;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      disabled={isSameAsFrom}
                      onClick={() => handleTransferToSelect(pm.id)}
                      className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 py-2 text-sm transition-colors whitespace-nowrap ${
                        isSameAsFrom
                          ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300'
                          : isSelected
                            ? 'border-sky-600 bg-sky-600 font-semibold text-white'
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
          </div>
        ) : (
          <>
            {/* Category Grid Selector (Fast Touch Targets) */}
            <div>
              <label className="mb-2.5 block text-sm font-medium text-slate-700">
                {dict.expenseForm.categoryLabel} *
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {filteredCategories.map((cat) => {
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
          </>
        )}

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
              isTransfer
                ? dict.expenseForm.transferDescriptionPlaceholder
                : isIncome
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
            className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-semibold text-white transition-colors active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300 ${
              isTransfer
                ? 'bg-sky-600 hover:bg-sky-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <Check size={18} />
            <span>
              {isSubmitting
                ? dict.common.saving
                : isTransfer
                  ? dict.expenseForm.saveTransferButton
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
