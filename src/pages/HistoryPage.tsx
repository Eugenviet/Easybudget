import { useState } from 'react';
import { Download, Pencil, RotateCcw, Search, Trash2 } from 'lucide-react';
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
import { summarizeCashflowByCurrency } from '../utils/analytics';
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
  onResetFilters: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => Promise<boolean> | boolean | void;
  onExportCsv: (rows: Transaction[]) => void;
}

export function HistoryPage({
  transactions,
  categories,
  paymentMethods,
  filters,
  language,
  dict,
  onFiltersChange,
  onResetFilters,
  onEditTransaction,
  onDeleteTransaction,
  onExportCsv,
}: HistoryPageProps) {
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const paymentMap = new Map(paymentMethods.map((p) => [p.id, p]));
  const cashflowByCurrency = summarizeCashflowByCurrency(transactions);

  const hasActiveFilters =
    filters.type !== 'all' ||
    Boolean(filters.search) ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    Boolean(filters.categoryId) ||
    Boolean(filters.paymentMethodId);

  const typeFilterOptions: Array<{ value: 'all' | TransactionType; label: string }> = [
    { value: 'all', label: dict.history.filterTypeAll },
    { value: 'expense', label: dict.history.filterTypeExpense },
    { value: 'income', label: dict.history.filterTypeIncome },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {dict.history.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{dict.history.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => onExportCsv(transactions)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Download size={16} />
          <span>{dict.common.exportCsv}</span>
        </button>
      </div>

      {/* Filters Panel */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        {/* Operation Type Filter Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
          {typeFilterOptions.map((opt) => {
            const isActive = filters.type === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onFiltersChange({ ...filters, type: opt.value })}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? opt.value === 'income'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {/* Search */}
          <div className="relative sm:col-span-2">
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

          {/* Category filter */}
          <div>
            <select
              aria-label={dict.history.filterCategory}
              value={filters.categoryId}
              onChange={(e) =>
                onFiltersChange({ ...filters, categoryId: e.target.value })
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
            >
              <option value="">
                {dict.history.filterCategory}: {dict.common.all}
              </option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {resolveCategoryName(cat, language)}
                </option>
              ))}
            </select>
          </div>

          {/* Payment Method filter */}
          <div>
            <select
              aria-label={dict.history.filterPaymentMethod}
              value={filters.paymentMethodId}
              onChange={(e) =>
                onFiltersChange({ ...filters, paymentMethodId: e.target.value })
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
            >
              <option value="">
                {dict.history.filterPaymentMethod}: {dict.common.all}
              </option>
              {paymentMethods.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {resolvePaymentMethodName(pm, language)}
                </option>
              ))}
            </select>
          </div>

          {/* Date From */}
          <div>
            <input
              type="date"
              aria-label={dict.history.filterDateFrom}
              value={filters.dateFrom}
              onChange={(e) =>
                onFiltersChange({ ...filters, dateFrom: e.target.value })
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
            />
          </div>

          {/* Date To */}
          <div>
            <input
              type="date"
              aria-label={dict.history.filterDateTo}
              value={filters.dateTo}
              onChange={(e) =>
                onFiltersChange({ ...filters, dateTo: e.target.value })
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        {/* Sort + Filtered Summary Strip (Separate Income, Expense, and Net Difference) */}
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
            <div>
              <span className="text-slate-500">{dict.history.filteredCountLabel}: </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {transactions.length}
              </span>
            </div>

            {cashflowByCurrency.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <div>
                  <span className="text-slate-500">{dict.history.summaryIncomeLabel}: </span>
                  <span className="font-mono-tabular font-bold text-emerald-700">
                    {cashflowByCurrency
                      .map(
                        (item) =>
                          `${item.income > 0 ? '+' : ''}${formatMoney(
                            item.income,
                            item.currency,
                            language
                          )}`
                      )
                      .join(' · ')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">{dict.history.summaryExpenseLabel}: </span>
                  <span className="font-mono-tabular font-bold text-slate-900">
                    {cashflowByCurrency
                      .map(
                        (item) =>
                          `${item.expense > 0 ? '-' : ''}${formatMoney(
                            item.expense,
                            item.currency,
                            language
                          )}`
                      )
                      .join(' · ')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">{dict.history.summaryBalanceLabel}: </span>
                  <span className="font-mono-tabular font-bold text-slate-900">
                    {cashflowByCurrency.map((item, idx) => (
                      <span
                        key={item.currency}
                        className={
                          item.net > 0
                            ? 'text-emerald-700'
                            : item.net < 0
                              ? 'text-red-600'
                              : 'text-slate-900'
                        }
                      >
                        {idx > 0 ? ' · ' : ''}
                        {item.net > 0 ? '+' : ''}
                        {formatMoney(item.net, item.currency, language)}
                      </span>
                    ))}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label={dict.history.sortLabel}
              value={filters.sortBy}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  sortBy: e.target.value as TransactionFilters['sortBy'],
                })
              }
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-emerald-600"
            >
              <option value="date-desc">{dict.history.sortOptions['date-desc']}</option>
              <option value="date-asc">{dict.history.sortOptions['date-asc']}</option>
              <option value="amount-desc">{dict.history.sortOptions['amount-desc']}</option>
              <option value="amount-asc">{dict.history.sortOptions['amount-asc']}</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                <RotateCcw size={13} />
                <span>{dict.common.resetFilters}</span>
              </button>
            )}
          </div>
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
              const catName = resolveCategoryName(cat, language);
              const pmName = resolvePaymentMethodName(pm, language);
              const isIncome = tx.type === 'income';

              return (
                <div key={tx.id} className="flex items-start justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-start gap-3">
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

                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {tx.description || catName}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        <span className="tabular-nums">
                          {formatDisplayDate(tx.transactionDate, language)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            isIncome ? 'font-medium text-emerald-700' : 'text-slate-600'
                          }
                        >
                          {dict.transactionTypes[tx.type]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{catName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{pmName}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span
                      className={`font-mono-tabular text-sm font-bold ${
                        isIncome ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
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
                  const catName = resolveCategoryName(cat, language);
                  const pmName = resolvePaymentMethodName(pm, language);
                  const isIncome = tx.type === 'income';

                  return (
                    <tr key={tx.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                        <div>{formatDisplayDate(tx.transactionDate, language)}</div>
                        <div
                          className={`text-[11px] font-medium ${
                            isIncome ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {dict.transactionTypes[tx.type]}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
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
                      <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                        {pmName}
                      </td>
                      <td
                        className={`font-mono-tabular px-5 py-3.5 text-right font-semibold whitespace-nowrap ${
                          isIncome ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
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
