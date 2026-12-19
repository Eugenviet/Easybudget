import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Banknote,
  Landmark,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { DailyExpensesChart } from '../components/DailyExpensesChart';
import { resolveCategoryName, resolvePaymentMethodName } from '../i18n';
import type { TranslationDictionary } from '../i18n/types';
import type {
  AppSection,
  Category,
  Currency,
  Language,
  PaymentMethod,
  PeriodPreset,
  Transaction,
  TransactionType,
} from '../types/budget';
import type { DashboardAnalytics } from '../utils/analytics';
import { formatDisplayDate, type DateRange } from '../utils/dates';
import { formatMoney } from '../utils/money';

interface DashboardPageProps {
  analytics: DashboardAnalytics;
  categories: Category[];
  paymentMethods: PaymentMethod[];
  primaryCurrency: Currency;
  language: Language;
  periodPreset: PeriodPreset;
  customRange: DateRange;
  hasDemoTransactions: boolean;
  totalTransactionsCount: number;
  dict: TranslationDictionary;
  onPeriodChange: (preset: PeriodPreset) => void;
  onCustomRangeChange: (range: DateRange) => void;
  onNavigate: (section: AppSection) => void;
  onCategoryClick: (
    categoryId: string,
    range: DateRange,
    txType?: 'all' | TransactionType
  ) => void;
  onEditTransaction: (tx: Transaction) => void;
  onClearDemo: () => void;
  onOpenDateInHistory: (date: string, txType?: 'all' | TransactionType) => void;
}

const PERIOD_PRESETS: PeriodPreset[] = [
  'today',
  'yesterday',
  'last7days',
  'thisWeek',
  'thisMonth',
  'prevMonth',
  'custom',
];

function formatSignedNet(amount: number, currency: Currency, language: Language): string {
  if (amount > 0) {
    return `+${formatMoney(amount, currency, language)}`;
  }
  return formatMoney(amount, currency, language);
}

export function DashboardPage({
  analytics,
  categories,
  paymentMethods,
  primaryCurrency,
  language,
  periodPreset,
  customRange,
  hasDemoTransactions,
  totalTransactionsCount,
  dict,
  onPeriodChange,
  onCustomRangeChange,
  onNavigate,
  onCategoryClick,
  onEditTransaction,
  onClearDemo,
  onOpenDateInHistory,
}: DashboardPageProps) {
  const [analyticsMode, setAnalyticsMode] = useState<'expense' | 'income'>('expense');

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const paymentMap = new Map(paymentMethods.map((p) => [p.id, p]));

  const activeBreakdown =
    analyticsMode === 'income'
      ? analytics.incomeCategoryBreakdown
      : analytics.categoryBreakdown;

  return (
    <div className="space-y-6">
      {/* Header + Period Controls */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {dict.dashboard.title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {formatDisplayDate(analytics.periodRange.from, language)}
              {analytics.periodRange.from !== analytics.periodRange.to &&
                ` – ${formatDisplayDate(analytics.periodRange.to, language)}`}
            </p>
          </div>

          {/* Scrollable horizontal period filter tabs on mobile */}
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
              {PERIOD_PRESETS.map((preset) => {
                const isActive = periodPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onPeriodChange(preset)}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {dict.periods[preset]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Custom Date Range Pickers */}
        {periodPreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">
                {dict.dashboard.customFrom}
              </label>
              <input
                type="date"
                value={customRange.from}
                onChange={(e) =>
                  onCustomRangeChange({ ...customRange, from: e.target.value })
                }
                className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">
                {dict.dashboard.customTo}
              </label>
              <input
                type="date"
                value={customRange.to}
                onChange={(e) =>
                  onCustomRangeChange({ ...customRange, to: e.target.value })
                }
                className="min-h-[40px] rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>
          </div>
        )}
      </div>

      {/* Honest Demo Data Notice */}
      {hasDemoTransactions && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
          <p className="text-xs leading-relaxed text-slate-600">
            {dict.dashboard.demoBannerText}
          </p>
          <button
            type="button"
            onClick={onClearDemo}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <Trash2 size={14} />
            <span>{dict.dashboard.clearDemoButton}</span>
          </button>
        </div>
      )}

      {/* My Money Balances: Cash, Bank, Total */}
      <section aria-labelledby="my-money-heading" className="space-y-3">
        <h3 id="my-money-heading" className="text-sm font-semibold text-slate-700">
          {dict.dashboard.myMoneyTitle}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                {dict.dashboard.cashBalanceLabel}
              </span>
              <Banknote size={16} className="text-emerald-600" />
            </div>
            <div
              className={`font-mono-tabular mt-2 text-2xl font-bold tracking-tight ${
                analytics.moneyBalances.cash < 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {formatMoney(analytics.moneyBalances.cash, primaryCurrency, language)}
            </div>
            {analytics.moneyBalances.otherCurrencies.length > 0 && (
              <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {analytics.moneyBalances.otherCurrencies
                  .map((oc) => formatMoney(oc.cash, oc.currency, language))
                  .join(', ')}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                {dict.dashboard.bankBalanceLabel}
              </span>
              <Landmark size={16} className="text-sky-600" />
            </div>
            <div
              className={`font-mono-tabular mt-2 text-2xl font-bold tracking-tight ${
                analytics.moneyBalances.bank < 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {formatMoney(analytics.moneyBalances.bank, primaryCurrency, language)}
            </div>
            {analytics.moneyBalances.otherCurrencies.length > 0 && (
              <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {analytics.moneyBalances.otherCurrencies
                  .map((oc) => formatMoney(oc.bank, oc.currency, language))
                  .join(', ')}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-900">
                {dict.dashboard.totalBalanceLabel}
              </span>
              <Wallet size={16} className="text-emerald-700" />
            </div>
            <div
              className={`font-mono-tabular mt-2 text-2xl font-bold tracking-tight ${
                analytics.moneyBalances.total < 0 ? 'text-red-600' : 'text-emerald-800'
              }`}
            >
              {formatMoney(analytics.moneyBalances.total, primaryCurrency, language)}
            </div>
            {analytics.moneyBalances.otherCurrencies.length > 0 && (
              <div className="mt-1.5 text-xs text-emerald-800/80 tabular-nums">
                {analytics.moneyBalances.otherCurrencies
                  .map((oc) => formatMoney(oc.total, oc.currency, language))
                  .join(', ')}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Empty State when no transactions exist at all */}
      {totalTransactionsCount === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <h3 className="text-lg font-semibold text-slate-900">
            {dict.dashboard.emptyStateTitle}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
            {dict.dashboard.emptyStateDescription}
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => onNavigate('add')}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <Plus size={18} />
              <span>{dict.dashboard.emptyStateAction}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Period Cashflow KPIs: Income, Expenses, Balance */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="rounded-2xl border border-emerald-200/80 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">
                {dict.dashboard.periodIncome}
              </div>
              <div className="font-mono-tabular mt-2 text-2xl font-bold tracking-tight text-emerald-700">
                {analytics.periodIncome > 0 ? '+' : ''}
                {formatMoney(analytics.periodIncome, primaryCurrency, language)}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {analytics.periodIncomeCount} {dict.common.operationsCount}
                {analytics.periodIncomeOtherCurrencies.length > 0 && (
                  <>
                    {' · '}
                    {analytics.periodIncomeOtherCurrencies
                      .map((oc) => `+${formatMoney(oc.amount, oc.currency, language)}`)
                      .join(', ')}
                  </>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">
                {dict.dashboard.periodExpense}
              </div>
              <div className="font-mono-tabular mt-2 text-2xl font-bold tracking-tight text-slate-900">
                {analytics.periodTotal > 0 ? '-' : ''}
                {formatMoney(analytics.periodTotal, primaryCurrency, language)}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {analytics.periodCount} {dict.common.operationsCount}
                {analytics.periodOtherCurrencies.length > 0 && (
                  <>
                    {' · '}
                    {analytics.periodOtherCurrencies
                      .map((oc) => `-${formatMoney(oc.amount, oc.currency, language)}`)
                      .join(', ')}
                  </>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-900/15 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">
                  {dict.dashboard.periodBalance}
                </span>
                <span className="text-[11px] text-slate-400">
                  {dict.dashboard.balanceFormulaHint}
                </span>
              </div>
              <div
                className={`font-mono-tabular mt-2 text-2xl font-bold tracking-tight ${
                  analytics.periodBalance > 0
                    ? 'text-emerald-700'
                    : analytics.periodBalance < 0
                      ? 'text-red-600'
                      : 'text-slate-900'
                }`}
              >
                {formatSignedNet(analytics.periodBalance, primaryCurrency, language)}
              </div>
              <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {analytics.periodIncomeCount + analytics.periodCount} {dict.common.operationsCount}
                {analytics.periodBalanceOtherCurrencies.length > 0 && (
                  <>
                    {' · '}
                    {analytics.periodBalanceOtherCurrencies
                      .map((oc) => formatSignedNet(oc.amount, oc.currency, language))
                      .join(', ')}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Quick Expense Pace Strip */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">
                {dict.dashboard.todayTotal}
              </div>
              <div className="font-mono-tabular mt-1.5 text-base font-bold tracking-tight text-slate-900 sm:text-xl">
                {formatMoney(analytics.todayTotal, primaryCurrency, language)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.todayCount} {dict.common.operationsCount}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">
                {dict.dashboard.last7DaysTotal}
              </div>
              <div className="font-mono-tabular mt-1.5 text-base font-bold tracking-tight text-slate-900 sm:text-xl">
                {formatMoney(analytics.last7DaysTotal, primaryCurrency, language)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.last7DaysCount} {dict.common.operationsCount}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">
                {dict.dashboard.thisMonthTotal}
              </div>
              <div className="font-mono-tabular mt-1.5 text-base font-bold tracking-tight text-slate-900 sm:text-xl">
                {formatMoney(analytics.thisMonthTotal, primaryCurrency, language)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {analytics.thisMonthCount} {dict.common.operationsCount}
              </div>
            </div>
          </div>

          {/* Analytics Grid: Daily Chart + Category Breakdown (Strictly Separated by Type) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <DailyExpensesChart
                expenseSeries={analytics.dailySeries}
                incomeSeries={analytics.dailyIncomeSeries}
                mode={analyticsMode}
                onModeChange={setAnalyticsMode}
                currency={primaryCurrency}
                language={language}
                dict={dict}
                onSelectDate={onOpenDateInHistory}
              />
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {dict.dashboard.categoryBreakdownTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {dict.dashboard.categoryBreakdownHint}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setAnalyticsMode('expense')}
                    className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      analyticsMode === 'expense'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {dict.transactionTypes.expense}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnalyticsMode('income')}
                    className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      analyticsMode === 'income'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {dict.transactionTypes.income}
                  </button>
                </div>
              </div>

              {activeBreakdown.length === 0 ? (
                <div className="mt-6 flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center text-sm text-slate-500">
                  {analyticsMode === 'income'
                    ? dict.dashboard.noIncomePeriod
                    : dict.dashboard.noExpensesPeriod}
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {activeBreakdown.map((item) => (
                    <button
                      key={item.category.id}
                      type="button"
                      onClick={() =>
                        onCategoryClick(
                          item.category.id,
                          analytics.periodRange,
                          analyticsMode
                        )
                      }
                      className="group flex min-h-[56px] w-full flex-col justify-center gap-2 py-3 text-left transition-colors hover:bg-slate-50/80"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                            style={{ backgroundColor: `${item.category.color}18` }}
                          >
                            <CategoryIcon
                              icon={item.category.icon}
                              color={item.category.color}
                              size={15}
                            />
                          </span>
                          <span className="truncate text-sm font-medium text-slate-800 group-hover:text-slate-950">
                            {resolveCategoryName(item.category, language)}
                          </span>
                        </div>

                        <div className="shrink-0 text-right">
                          <span
                            className={`font-mono-tabular text-sm font-semibold ${
                              analyticsMode === 'income'
                                ? 'text-emerald-700'
                                : 'text-slate-900'
                            }`}
                          >
                            {analyticsMode === 'income' ? '+' : '-'}
                            {formatMoney(item.totalPrimary, primaryCurrency, language)}
                          </span>
                          <span className="ml-2 text-xs text-slate-400 tabular-nums">
                            {item.percentage}%
                          </span>
                        </div>
                      </div>

                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.max(2, item.percentage))}%`,
                            backgroundColor: item.category.color,
                          }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Recent Transactions */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
              <h3 className="text-base font-semibold text-slate-900">
                {dict.dashboard.recentTransactionsTitle}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
              >
                <span>{dict.dashboard.viewAllHistory}</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {analytics.recentTransactions.map((tx) => {
                const cat = categoryMap.get(tx.categoryId);
                const pm = paymentMap.get(tx.paymentMethodId);
                const toPm = tx.toPaymentMethodId
                  ? paymentMap.get(tx.toPaymentMethodId)
                  : undefined;
                const catName = resolveCategoryName(cat, language);
                const pmName = resolvePaymentMethodName(pm, language);
                const toPmName = resolvePaymentMethodName(toPm, language);
                const isIncome = tx.type === 'income';
                const isTransfer = tx.type === 'transfer';
                const transferDirection = `${pmName} → ${toPmName}`;

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70 sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      {isTransfer ? (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                          <ArrowLeftRight size={18} />
                        </div>
                      ) : (
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${cat?.color ?? '#64748B'}18` }}
                        >
                          <CategoryIcon
                            icon={cat?.icon ?? 'folder'}
                            color={cat?.color ?? '#64748B'}
                            size={18}
                          />
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {tx.description || (isTransfer ? transferDirection : catName)}
                          </span>
                          {tx.isDemo && (
                            <span className="text-[11px] font-medium text-slate-400">
                              · {dict.common.demoTag}
                            </span>
                          )}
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

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono-tabular text-sm font-semibold ${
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
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                        aria-label={dict.common.edit}
                      >
                        <Pencil size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
