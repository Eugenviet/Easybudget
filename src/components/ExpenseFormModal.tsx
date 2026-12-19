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
import { ArrowLeftRight, X } from 'lucide-react';
import { resolveCategoryName, resolvePaymentMethodName } from '../i18n';
import type { TranslationDictionary } from '../i18n/types';
import type { UpdateExpenseInput } from '../services/budgetService';
import type {
  Category,
  Language,
  PaymentMethod,
  Transaction,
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

interface ExpenseFormModalProps {
  transaction: Transaction | null;
  categories: Category[];
  paymentMethods: PaymentMethod[];
  language: Language;
  dict: TranslationDictionary;
  onSave: (input: UpdateExpenseInput) => Promise<boolean> | boolean | void;
  onClose: () => void;
}

export function ExpenseFormModal({
  transaction,
  categories,
  paymentMethods,
  language,
  dict,
  onSave,
  onClose,
}: ExpenseFormModalProps) {
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const nextCursorRef = useRef<number | null>(null);

  const [transactionType, setTransactionType] = useState<TransactionType>('expense');
  const [amountRaw, setAmountRaw] = useState('');
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [toPaymentMethodId, setToPaymentMethodId] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectablePaymentMethods = useMemo(() => {
    if (!transaction) return [];
    return paymentMethods.filter(
      (pm) =>
        pm.isActive ||
        pm.id === transaction.paymentMethodId ||
        pm.id === transaction.toPaymentMethodId
    );
  }, [paymentMethods, transaction]);

  useEffect(() => {
    if (transaction) {
      setTransactionType(transaction.type);
      setAmountRaw(formatMoneyInput(String(transaction.amount)));
      setDate(transaction.transactionDate);
      setCategoryId(transaction.categoryId);
      setPaymentMethodId(transaction.paymentMethodId);
      const fallbackTo =
        paymentMethods.find((pm) => pm.isActive && pm.id !== transaction.paymentMethodId)?.id ??
        paymentMethods.find((pm) => pm.id !== transaction.paymentMethodId)?.id ??
        '';
      setToPaymentMethodId(transaction.toPaymentMethodId ?? fallbackTo);
      setDescription(transaction.description);
      setError('');
    }
  }, [transaction, paymentMethods]);

  useLayoutEffect(() => {
    const input = amountInputRef.current;
    const cursor = nextCursorRef.current;
    if (cursor !== null && input && document.activeElement === input) {
      input.setSelectionRange(cursor, cursor);
    }
    nextCursorRef.current = null;
  }, [amountRaw]);

  const selectableCategories = useMemo(() => {
    if (!transaction || transactionType === 'transfer') return [];
    const matching = categories.filter(
      (c) =>
        isCategoryForTransactionType(c, transactionType) &&
        (c.isActive || c.id === transaction.categoryId)
    );
    if (
      transactionType === transaction.type &&
      transaction.categoryId &&
      !matching.some((c) => c.id === transaction.categoryId)
    ) {
      const assigned = categories.find((c) => c.id === transaction.categoryId);
      if (assigned) {
        return [assigned, ...matching];
      }
    }
    return matching;
  }, [categories, transaction, transactionType]);

  if (!transaction) return null;

  const handleTypeSwitch = (nextType: TransactionType) => {
    if (nextType === transactionType) return;
    setTransactionType(nextType);
    setError('');

    if (nextType === 'transfer') {
      if (!toPaymentMethodId || toPaymentMethodId === paymentMethodId) {
        const other = selectablePaymentMethods.find((pm) => pm.id !== paymentMethodId);
        setToPaymentMethodId(other?.id ?? '');
      }
      return;
    }

    const nextMatching = categories.filter(
      (c) =>
        isCategoryForTransactionType(c, nextType) &&
        (c.isActive || c.id === transaction.categoryId)
    );
    if (!nextMatching.some((c) => c.id === categoryId)) {
      setCategoryId(nextMatching[0]?.id ?? '');
    }
  };

  const handleFromChange = (nextFrom: string) => {
    setError('');
    if (nextFrom === toPaymentMethodId) {
      const prevFrom = paymentMethodId;
      setPaymentMethodId(nextFrom);
      setToPaymentMethodId(
        prevFrom && prevFrom !== nextFrom
          ? prevFrom
          : selectablePaymentMethods.find((pm) => pm.id !== nextFrom)?.id ?? ''
      );
      return;
    }
    setPaymentMethodId(nextFrom);
  };

  const handleSwapTransferAccounts = () => {
    if (!paymentMethodId || !toPaymentMethodId || paymentMethodId === toPaymentMethodId) return;
    setError('');
    const prevFrom = paymentMethodId;
    setPaymentMethodId(toPaymentMethodId);
    setToPaymentMethodId(prevFrom);
  };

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

  const isTransfer = transactionType === 'transfer';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const parsed = parseMoneyInput(amountRaw, transaction.currency);
    if (parsed === null) {
      setError(dict.expenseForm.errors.invalidAmount);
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
      await onSave({
        id: transaction.id,
        type: transactionType,
        amount: parsed,
        transactionDate: date,
        categoryId: isTransfer ? '' : categoryId,
        paymentMethodId,
        toPaymentMethodId: isTransfer ? toPaymentMethodId : undefined,
        description,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-expense-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl border border-slate-200 bg-white p-6 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <h2 id="edit-expense-title" className="text-lg font-semibold text-slate-900">
            {dict.expenseForm.editTransactionTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label={dict.common.close}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              {dict.expenseForm.typeLabel}
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleTypeSwitch('expense')}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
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
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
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
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  transactionType === 'transfer'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {dict.transactionTypes.transfer}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {dict.expenseForm.amountLabel} ({transaction.currency}) *
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  ref={amountInputRef}
                  type="text"
                  inputMode={transaction.currency === 'VND' ? 'numeric' : 'decimal'}
                  value={amountRaw}
                  onChange={handleAmountChange}
                  onKeyDown={handleAmountKeyDown}
                  className="font-mono-tabular min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base font-semibold text-slate-900 outline-none transition-colors focus:border-emerald-600"
                  required
                />
                <button
                  type="button"
                  onClick={handleAppendThreeZeros}
                  aria-label="+000"
                  className="font-mono-tabular min-h-[44px] shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 active:scale-[0.98]"
                >
                  +000
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {dict.expenseForm.dateLabel} *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600"
                required
              />
            </div>
          </div>

          {isTransfer ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {dict.expenseForm.transferFromLabel} *
                  </label>
                  <select
                    value={paymentMethodId}
                    onChange={(e) => handleFromChange(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-sky-600"
                  >
                    {selectablePaymentMethods.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {resolvePaymentMethodName(pm, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600">
                    {dict.expenseForm.transferToLabel} *
                  </label>
                  <select
                    value={toPaymentMethodId}
                    onChange={(e) => {
                      setError('');
                      setToPaymentMethodId(e.target.value);
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-sky-600"
                  >
                    {selectablePaymentMethods.map((pm) => (
                      <option
                        key={pm.id}
                        value={pm.id}
                        disabled={pm.id === paymentMethodId}
                      >
                        {resolvePaymentMethodName(pm, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectablePaymentMethods.length >= 2 && (
                <div>
                  <button
                    type="button"
                    onClick={handleSwapTransferAccounts}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    <ArrowLeftRight size={13} />
                    <span>{dict.expenseForm.transferSwapButton}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  {dict.expenseForm.categoryLabel} *
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600"
                >
                  {selectableCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {resolveCategoryName(cat, language)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  {dict.expenseForm.paymentMethodLabel} *
                </label>
                <select
                  value={paymentMethodId}
                  onChange={(e) => setPaymentMethodId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600"
                >
                  {selectablePaymentMethods.map((pm) => (
                    <option key={pm.id} value={pm.id}>
                      {resolvePaymentMethodName(pm, language)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              {dict.expenseForm.descriptionLabel} ({dict.common.optional})
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isTransfer
                  ? dict.expenseForm.transferDescriptionPlaceholder
                  : transactionType === 'income'
                    ? dict.expenseForm.incomeDescriptionPlaceholder
                    : dict.expenseForm.descriptionPlaceholder
              }
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              {dict.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (isTransfer && selectablePaymentMethods.length < 2)}
              className={`min-h-[44px] rounded-xl px-5 py-2 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap ${
                isTransfer
                  ? 'bg-sky-600 hover:bg-sky-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isSubmitting ? dict.common.saving : dict.expenseForm.updateButton}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
