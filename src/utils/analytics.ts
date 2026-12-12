import type {
  Category,
  Currency,
  PeriodPreset,
  Transaction,
  TransactionFilters,
} from '../types/budget';
import {
  enumerateDatesInRange,
  getDateRangeForPreset,
  type DateRange,
} from './dates';
import { sumExactAmounts } from './money';

export interface CurrencyAmountSummary {
  currency: Currency;
  amount: number;
  count: number;
}

export interface CategoryBreakdownItem {
  category: Category;
  totalPrimary: number;
  percentage: number;
  count: number;
  otherCurrencies: CurrencyAmountSummary[];
}

export interface DailyChartPoint {
  date: string;
  amount: number;
  count: number;
}

export interface DashboardAnalytics {
  periodRange: DateRange;
  periodTotal: number;
  periodCount: number;
  periodOtherCurrencies: CurrencyAmountSummary[];
  todayTotal: number;
  todayCount: number;
  last7DaysTotal: number;
  last7DaysCount: number;
  thisMonthTotal: number;
  thisMonthCount: number;
  categoryBreakdown: CategoryBreakdownItem[];
  dailySeries: DailyChartPoint[];
  recentTransactions: Transaction[];
}

export function groupOtherCurrencies(
  transactions: Transaction[],
  primaryCurrency: Currency
): CurrencyAmountSummary[] {
  const map = new Map<Currency, number[]>();
  for (const tx of transactions) {
    if (tx.currency !== primaryCurrency) {
      const list = map.get(tx.currency) ?? [];
      list.push(tx.amount);
      map.set(tx.currency, list);
    }
  }
  const result: CurrencyAmountSummary[] = [];
  for (const [currency, amounts] of map.entries()) {
    result.push({
      currency,
      amount: sumExactAmounts(amounts, currency),
      count: amounts.length,
    });
  }
  return result;
}

export function sumPrimaryCurrency(
  transactions: Transaction[],
  primaryCurrency: Currency
): { total: number; count: number } {
  const matching = transactions.filter((t) => t.currency === primaryCurrency);
  return {
    total: sumExactAmounts(
      matching.map((t) => t.amount),
      primaryCurrency
    ),
    count: matching.length,
  };
}

export function computeDashboardAnalytics(
  allTransactions: Transaction[],
  categories: Category[],
  primaryCurrency: Currency,
  preset: PeriodPreset,
  customRange?: DateRange
): DashboardAnalytics {
  const expenses = allTransactions.filter((t) => t.type === 'expense');

  const periodRange = getDateRangeForPreset(preset, customRange);
  const todayRange = getDateRangeForPreset('today');
  const last7Range = getDateRangeForPreset('last7days');
  const monthRange = getDateRangeForPreset('thisMonth');

  const inRange = (tx: Transaction, range: DateRange) =>
    tx.transactionDate >= range.from && tx.transactionDate <= range.to;

  const periodExpenses = expenses.filter((t) => inRange(t, periodRange));
  const todayExpenses = expenses.filter((t) => inRange(t, todayRange));
  const last7Expenses = expenses.filter((t) => inRange(t, last7Range));
  const monthExpenses = expenses.filter((t) => inRange(t, monthRange));

  const periodPrimary = sumPrimaryCurrency(periodExpenses, primaryCurrency);
  const periodOtherCurrencies = groupOtherCurrencies(periodExpenses, primaryCurrency);
  const todayPrimary = sumPrimaryCurrency(todayExpenses, primaryCurrency);
  const last7Primary = sumPrimaryCurrency(last7Expenses, primaryCurrency);
  const monthPrimary = sumPrimaryCurrency(monthExpenses, primaryCurrency);

  // Category breakdown across period
  const categoryMap = new Map<string, Category>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }

  const byCategory = new Map<string, Transaction[]>();
  for (const tx of periodExpenses) {
    const arr = byCategory.get(tx.categoryId) ?? [];
    arr.push(tx);
    byCategory.set(tx.categoryId, arr);
  }

  const categoryBreakdown: CategoryBreakdownItem[] = [];
  for (const [catId, txs] of byCategory.entries()) {
    const category = categoryMap.get(catId);
    if (!category) continue;
    const primarySum = sumPrimaryCurrency(txs, primaryCurrency);
    const otherCurrencies = groupOtherCurrencies(txs, primaryCurrency);
    const percentage =
      periodPrimary.total > 0
        ? Math.round((primarySum.total / periodPrimary.total) * 1000) / 10
        : 0;
    categoryBreakdown.push({
      category,
      totalPrimary: primarySum.total,
      percentage,
      count: txs.length,
      otherCurrencies,
    });
  }

  categoryBreakdown.sort((a, b) => {
    if (b.totalPrimary !== a.totalPrimary) {
      return b.totalPrimary - a.totalPrimary;
    }
    return b.count - a.count;
  });

  // Daily chart series in primary currency
  const dates = enumerateDatesInRange(periodRange.from, periodRange.to, 62);
  const byDate = new Map<string, number[]>();
  const countByDate = new Map<string, number>();

  for (const tx of periodExpenses) {
    countByDate.set(tx.transactionDate, (countByDate.get(tx.transactionDate) ?? 0) + 1);
    if (tx.currency === primaryCurrency) {
      const list = byDate.get(tx.transactionDate) ?? [];
      list.push(tx.amount);
      byDate.set(tx.transactionDate, list);
    }
  }

  const dailySeries: DailyChartPoint[] = dates.map((date) => ({
    date,
    amount: sumExactAmounts(byDate.get(date) ?? [], primaryCurrency),
    count: countByDate.get(date) ?? 0,
  }));

  const recentTransactions = [...expenses]
    .sort((a, b) => {
      if (b.transactionDate !== a.transactionDate) {
        return b.transactionDate.localeCompare(a.transactionDate);
      }
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 6);

  return {
    periodRange,
    periodTotal: periodPrimary.total,
    periodCount: periodExpenses.length,
    periodOtherCurrencies,
    todayTotal: todayPrimary.total,
    todayCount: todayExpenses.length,
    last7DaysTotal: last7Primary.total,
    last7DaysCount: last7Expenses.length,
    thisMonthTotal: monthPrimary.total,
    thisMonthCount: monthExpenses.length,
    categoryBreakdown,
    dailySeries,
    recentTransactions,
  };
}

export function filterAndSortTransactions(
  transactions: Transaction[],
  filters: TransactionFilters
): Transaction[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = transactions.filter((tx) => {
    if (tx.type !== 'expense') return false;
    if (filters.dateFrom && tx.transactionDate < filters.dateFrom) return false;
    if (filters.dateTo && tx.transactionDate > filters.dateTo) return false;
    if (filters.categoryId && tx.categoryId !== filters.categoryId) return false;
    if (filters.paymentMethodId && tx.paymentMethodId !== filters.paymentMethodId) return false;
    if (query) {
      const descMatch = tx.description.toLowerCase().includes(query);
      const amountMatch = String(tx.amount).includes(query);
      if (!descMatch && !amountMatch) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'date-asc':
        if (a.transactionDate !== b.transactionDate) {
          return a.transactionDate.localeCompare(b.transactionDate);
        }
        return a.createdAt.localeCompare(b.createdAt);
      case 'amount-desc':
        return b.amount - a.amount;
      case 'amount-asc':
        return a.amount - b.amount;
      case 'date-desc':
      default:
        if (b.transactionDate !== a.transactionDate) {
          return b.transactionDate.localeCompare(a.transactionDate);
        }
        return b.createdAt.localeCompare(a.createdAt);
    }
  });
}

export function summarizeTransactionsByCurrency(
  transactions: Transaction[]
): CurrencyAmountSummary[] {
  const map = new Map<Currency, number[]>();
  for (const tx of transactions) {
    const list = map.get(tx.currency) ?? [];
    list.push(tx.amount);
    map.set(tx.currency, list);
  }
  const summary: CurrencyAmountSummary[] = [];
  for (const [currency, amounts] of map.entries()) {
    summary.push({
      currency,
      amount: sumExactAmounts(amounts, currency),
      count: amounts.length,
    });
  }
  return summary;
}
