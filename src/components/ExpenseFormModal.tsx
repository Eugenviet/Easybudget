import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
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
import { parseMoneyInput } from '../utils/money';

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
  const [transactionType, setTransactionType] = useState<TransactionType>('expense');
  const [amountRaw, setAmountRaw] = useState('');
  const [date, setDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (transaction) {
      setTransactionType(transaction.type);
      setAmountRaw(String(transaction.amount));
      setDate(transaction.transactionDate);
      setCategoryId(transaction.categoryId);
      setPaymentMethodId(transaction.paymentMethodId);
      setDescription(transaction.description);
      setError('');
    }
  }, [transaction]);

  if (!transaction) return null;

  // Include currently assigned category/payment method even if later disabled,
  // so historical records stay editable without breaking links.
  const selectableCategories = categories.filter(
    (c) => c.isActive || c.id === transaction.categoryId
  );
  const selectablePaymentMethods = paymentMethods.filter(
    (pm) => pm.isActive || pm.id === transaction.paymentMethodId
  );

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
      await onSave({
        id: transaction.id,
        type: transactionType,
        amount: parsed,
        transactionDate: date,
        categoryId,
        paymentMethodId,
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
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTransactionType('expense')}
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
                onClick={() => setTransactionType('income')}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  transactionType === 'income'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {dict.transactionTypes.income}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {dict.expenseForm.amountLabel} ({transaction.currency}) *
              </label>
              <input
                type="text"
                inputMode={transaction.currency === 'VND' ? 'numeric' : 'decimal'}
                value={amountRaw}
                onChange={(e) => setAmountRaw(e.target.value)}
                className="font-mono-tabular min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base font-semibold text-slate-900 outline-none transition-colors focus:border-emerald-600"
                required
              />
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

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              {dict.expenseForm.descriptionLabel} ({dict.common.optional})
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                transactionType === 'income'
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
              disabled={isSubmitting}
              className="min-h-[44px] rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap"
            >
              {isSubmitting ? dict.common.saving : dict.expenseForm.updateButton}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
