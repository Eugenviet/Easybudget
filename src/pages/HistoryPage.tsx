import { useState } from 'react';
import { ArrowLeftRight, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { resolveCategoryName, resolvePaymentMethodName } from '../i18n';
import type { TranslationDictionary } from '../i18n/types';
import type {
  Category,
  Language,
  PaymentMethod,
  Transaction,
  TransactionFilters,
  TransactionType,
} from '../types/budget';
import { formatDisplayDate } from '../utils/dates';
import { formatMoney } from '../utils/money';

interface HistoryPageProps {
  transactions: Transaction[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  filters: TransactionFilters;
  language: Language;
  dict: TranslationDictionary;
  onFiltersChange: (next: TransactionFilters) => void;
  onAddTransaction: (type: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => Promise<boolean> | boolean | void;
}

export function HistoryPage({
  transactions,
  categories,
  paymentMethods,
  filters,
  language,
  dict,
  onFiltersChange,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
}: HistoryPageProps) {
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const paymentMap = new Map(paymentMethods.map((p) => [p.id, p]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {dict.history.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{dict.history.subtitle}</p>
        </div>

        {/* Desktop Three Actions: Income, Expense, Transfer */}
        <div className="hidden items-center gap-2 md:flex shrink-0">
          <button
            type="button"
            onClick={() => onAddTransaction('income')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99] whitespace-nowrap"
          >
            <Plus size={16} />
            <span>{dict.transactionTypes.income}</span>
          </button>

          <button
            type="button"
            onClick={() => onAddTransaction('expense')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 active:scale-[0.99] whitespace-nowrap"
          >
            <Plus size={16} />
            <span>{dict.transactionTypes.expense}</span>
          </button>

          <button
            type="button"
            onClick={() => onAddTransaction('transfer')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-sky-800 transition-colors hover:bg-sky-100 active:scale-[0.99] whitespace-nowrap"
          >
            <ArrowLeftRight size={16} />
            <span>{dict.transactionTypes.transfer}</span>
          </button>
        </div>

        {/* Mobile Three Actions: Income, Expense, Transfer */}
        <div className="grid grid-cols-3 gap-2 md:hidden">
          <button
            type="button"
            onClick={() => onAddTransaction('income')}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2 py-2 text-xs font-semibold text-white shadow-xs transition-transform active:scale-95 whitespace-nowrap"
          >
            <Plus size={15} className="shrink-0" />
            <span className="truncate">{dict.transactionTypes.income}</span>
          </button>

          <button
            type="button"
            onClick={() => onAddTransaction('expense')}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl bg-slate-900 px-2 py-2 text-xs font-semibold text-white shadow-xs transition-transform active:scale-95 whitespace-nowrap"
          >
            <Plus size={15} className="shrink-0" />
            <span className="truncate">{dict.transactionTypes.expense}</span>
          </button>

          <button
            type="button"
            onClick={() => onAddTransaction('transfer')}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2 py-2 text-xs font-semibold text-sky-800 shadow-xs transition-transform active:scale-95 whitespace-nowrap"
          >
            <ArrowLeftRight size={15} className="shrink-0" />
            <span className="truncate">{dict.transactionTypes.transfer}</span>
          </button>
        </div>
      </div>

      {/* Search & Sort Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={filters.search}
              onChange={(e) =>
                onFiltersChange({ ...filters, search: e.target.value })
              }
              placeholder={dict.history.searchPlaceholder}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/50 pr-3 pl-10 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:bg-white"
            />
          </div>

          <select
            aria-label={dict.history.sortLabel}
            value={filters.sortBy}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                sortBy: e.target.value as TransactionFilters['sortBy'],
              })
            }
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 outline-none focus:border-emerald-600 sm:w-52"
          >
            <option value="date-desc">{dict.history.sortOptions['date-desc']}</option>
            <option value="date-asc">{dict.history.sortOptions['date-asc']}</option>
            <option value="amount-desc">{dict.history.sortOptions['amount-desc']}</option>
            <option value="amount-asc">{dict.history.sortOptions['amount-asc']}</option>
          </select>
        </div>
      </div>

      {/* Results List */}
      {transactions.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <h3 className="text-base font-semibold text-slate-900">
            {dict.history.emptyFilteredTitle}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {dict.history.emptyFilteredDescription}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {/* Mobile Compact Cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {transactions.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              const pm = paymentMap.get(tx.paymentMethodId);
              const toPm = tx.toPaymentMethodId ? paymentMap.get(tx.toPaymentMethodId) : undefined;
              const catName = resolveCategoryName(cat, language);
              const pmName = resolvePaymentMethodName(pm, language);
              const toPmName = resolvePaymentMethodName(toPm, language);
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';
              const transferDirection = `${pmName} → ${toPmName}`;

              return (
                <div key={tx.id} className="flex items-start justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    {isTransfer ? (
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                        <ArrowLeftRight size={17} />
                      </div>
                    ) : (
                      <div
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{ backgroundColor: `${cat?.color ?? '#64748B'}18` }}
                      >
                        <CategoryIcon
                          icon={cat?.icon ?? 'folder'}
                          color={cat?.color ?? '#64748B'}
                          size={17}
                        />
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {tx.description || (isTransfer ? transferDirection : catName)}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span className="tabular-nums">
                          {formatDisplayDate(tx.transactionDate, language)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            isTransfer
                              ? 'font-medium text-sky-700'
                              : isIncome
                                ? 'font-medium text-emerald-700'
                                : 'text-slate-600'
                          }
                        >
                          {dict.transactionTypes[tx.type]}
                        </span>
                        <span aria-hidden="true">·</span>
                        {isTransfer ? (
                          <span className="font-medium text-slate-700">{transferDirection}</span>
                        ) : (
                          <>
                            <span>{catName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{pmName}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span
                      className={`font-mono-tabular text-sm font-bold ${
                        isTransfer
                          ? 'text-sky-700'
                          : isIncome
                            ? 'text-emerald-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {isTransfer ? '' : isIncome ? '+' : '-'}
                      {formatMoney(tx.amount, tx.currency, language)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        aria-label={dict.common.edit}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(tx.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={dict.common.delete}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3.5">{dict.history.tableHeaders.date}</th>
                  <th className="px-5 py-3.5">{dict.history.tableHeaders.category}</th>
                  <th className="px-5 py-3.5">{dict.history.tableHeaders.description}</th>
                  <th className="px-5 py-3.5">{dict.history.tableHeaders.paymentMethod}</th>
                  <th className="px-5 py-3.5 text-right">{dict.history.tableHeaders.amount}</th>
                  <th className="px-5 py-3.5 text-right">{dict.history.tableHeaders.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => {
                  const cat = categoryMap.get(tx.categoryId);
                  const pm = paymentMap.get(tx.paymentMethodId);
                  const toPm = tx.toPaymentMethodId ? paymentMap.get(tx.toPaymentMethodId) : undefined;
                  const catName = resolveCategoryName(cat, language);
                  const pmName = resolvePaymentMethodName(pm, language);
                  const toPmName = resolvePaymentMethodName(toPm, language);
                  const isIncome = tx.type === 'income';
                  const isTransfer = tx.type === 'transfer';
                  const transferDirection = `${pmName} → ${toPmName}`;

                  return (
                    <tr
                      key={tx.id}
                      className={`transition-colors ${
                        isTransfer ? 'bg-sky-50/20 hover:bg-sky-50/40' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="px-5 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                        <div>{formatDisplayDate(tx.transactionDate, language)}</div>
                        <div
                          className={`text-[11px] font-medium ${
                            isTransfer
                              ? 'text-sky-700'
                              : isIncome
                                ? 'text-emerald-700'
                                : 'text-slate-400'
                          }`}
                        >
                          {dict.transactionTypes[tx.type]}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {isTransfer ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                              <ArrowLeftRight size={15} />
                            </span>
                            <span className="font-medium text-sky-800">
                              {dict.transactionTypes.transfer}
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <span
                              className="flex h-7 w-7 items-center justify-center rounded-lg"
                              style={{ backgroundColor: `${cat?.color ?? '#64748B'}18` }}
                            >
                              <CategoryIcon
                                icon={cat?.icon ?? 'folder'}
                                color={cat?.color ?? '#64748B'}
                                size={15}
                              />
                            </span>
                            <span className="font-medium text-slate-800">{catName}</span>
                          </div>
                        )}
                      </td>
                      <td className="max-w-xs truncate px-5 py-3.5 text-slate-700">
                        {tx.description ? (
                          <span>{tx.description}</span>
                        ) : (
                          <span className="text-slate-400">{dict.common.noDescription}</span>
                        )}
                        {tx.isDemo && (
                          <span className="ml-2 text-xs text-slate-400">
                            · {dict.common.demoTag}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {isTransfer ? (
                          <span className="font-medium text-sky-800">{transferDirection}</span>
                        ) : (
                          <span className="text-slate-600">{pmName}</span>
                        )}
                      </td>
                      <td
                        className={`font-mono-tabular px-5 py-3.5 text-right font-semibold whitespace-nowrap ${
                          isTransfer
                            ? 'text-sky-700'
                            : isIncome
                              ? 'text-emerald-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {isTransfer ? '' : isIncome ? '+' : '-'}
                        {formatMoney(tx.amount, tx.currency, language)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                            title={dict.common.edit}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetId(tx.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                            title={dict.common.delete}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={deleteTargetId !== null}
        title={dict.history.deleteConfirmTitle}
        message={dict.history.deleteConfirmMessage}
        confirmLabel={dict.common.delete}
        cancelLabel={dict.common.cancel}
        isConfirming={isDeleting}
        loadingLabel={dict.common.saving}
        onCancel={() => {
          if (!isDeleting) setDeleteTargetId(null);
        }}
        onConfirm={async () => {
          if (!deleteTargetId || isDeleting) return;
          setIsDeleting(true);
          try {
            const ok = await onDeleteTransaction(deleteTargetId);
            if (ok !== false) {
              setDeleteTargetId(null);
            }
          } finally {
            setIsDeleting(false);
          }
        }}
      />
    </div>
  );
}
