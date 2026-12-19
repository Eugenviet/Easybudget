import type {
  Category,
  Currency,
  PaymentMethod,
  PeriodPreset,
  Transaction,
  TransactionFilters,
} from '../types/budget';
import {
  enumerateDatesInRange,
  getDateRangeForPreset,
  type DateRange,
} from './dates';
import { fromMinorUnits, sumExactAmounts, toMinorUnits } from './money';

export interface CurrencyAmountSummary {
  currency: Currency;
  amount: number;
  count: number;
}

export interface CurrencyCashflowSummary {
  currency: Currency;
  income: number;
  expense: number;
  net: number;
  incomeCount: number;
  expenseCount: number;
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

export interface CurrencyMoneyBalance {
  currency: Currency;
  cash: number;
  bank: number;
  total: number;
}

export interface MoneyBalances {
  cash: number;
  bank: number;
  total: number;
  otherCurrencies: CurrencyMoneyBalance[];
}

export interface DashboardAnalytics {
  periodRange: DateRange;
  moneyBalances: MoneyBalances;
  periodTotal: number;
  periodCount: number;
  periodOtherCurrencies: CurrencyAmountSummary[];
  periodIncome: number;
  periodIncomeCount: number;
  periodIncomeOtherCurrencies: CurrencyAmountSummary[];
  periodBalance: number;
  periodBalanceOtherCurrencies: CurrencyAmountSummary[];
  todayTotal: number;
  todayCount: number;
  last7DaysTotal: number;
  last7DaysCount: number;
  thisMonthTotal: number;
  thisMonthCount: number;
  categoryBreakdown: CategoryBreakdownItem[];
  incomeCategoryBreakdown: CategoryBreakdownItem[];
  dailySeries: DailyChartPoint[];
  dailyIncomeSeries: DailyChartPoint[];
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

function subtractExact(a: number, b: number, currency: Currency): number {
  return fromMinorUnits(toMinorUnits(a, currency) - toMinorUnits(b, currency), currency);
}

function buildCategoryBreakdown(
  items: Transaction[],
  categoryMap: Map<string, Category>,
  primaryCurrency: Currency,
  totalPrimary: number
): CategoryBreakdownItem[] {
  const byCategory = new Map<string, Transaction[]>();
  for (const tx of items) {
    const arr = byCategory.get(tx.categoryId) ?? [];
    arr.push(tx);
    byCategory.set(tx.categoryId, arr);
  }

  const breakdown: CategoryBreakdownItem[] = [];
  for (const [catId, txs] of byCategory.entries()) {
    const category = categoryMap.get(catId);
    if (!category) continue;
    const primarySum = sumPrimaryCurrency(txs, primaryCurrency);
    const otherCurrencies = groupOtherCurrencies(txs, primaryCurrency);
    const percentage =
      totalPrimary > 0 ? Math.round((primarySum.total / totalPrimary) * 1000) / 10 : 0;
    breakdown.push({
      category,
      totalPrimary: primarySum.total,
      percentage,
      count: txs.length,
      otherCurrencies,
    });
  }

  return breakdown.sort((a, b) => {
    if (b.totalPrimary !== a.totalPrimary) {
      return b.totalPrimary - a.totalPrimary;
    }
    return b.count - a.count;
  });
}

function buildDailySeries(
  dates: string[],
  items: Transaction[],
  primaryCurrency: Currency
): DailyChartPoint[] {
  const byDate = new Map<string, number[]>();
  const countByDate = new Map<string, number>();

  for (const tx of items) {
    countByDate.set(tx.transactionDate, (countByDate.get(tx.transactionDate) ?? 0) + 1);
    if (tx.currency === primaryCurrency) {
      const list = byDate.get(tx.transactionDate) ?? [];
      list.push(tx.amount);
      byDate.set(tx.transactionDate, list);
    }
  }

  return dates.map((date) => ({
    date,
    amount: sumExactAmounts(byDate.get(date) ?? [], primaryCurrency),
    count: countByDate.get(date) ?? 0,
  }));
}

type BalanceBucket = 'cash' | 'bank';

function resolveBalanceBucket(pm: PaymentMethod | undefined): BalanceBucket | null {
  if (!pm) return null;
  if (pm.type === 'cash') return 'cash';
  if (pm.type === 'bank' || pm.type === 'card') return 'bank';
  return null;
}

export function computeMoneyBalances(
  allTransactions: Transaction[],
  paymentMethods: PaymentMethod[],
  primaryCurrency: Currency
): MoneyBalances {
  const pmMap = new Map(paymentMethods.map((pm) => [pm.id, pm]));
  const totalsByCurrency = new Map<Currency, { cashMinor: number; bankMinor: number }>();

  const ensureEntry = (currency: Currency) => {
    let entry = totalsByCurrency.get(currency);
    if (!entry) {
      entry = { cashMinor: 0, bankMinor: 0 };
      totalsByCurrency.set(currency, entry);
    }
    return entry;
  };

  for (const tx of allTransactions) {
    const entry = ensureEntry(tx.currency);
    const minor = toMinorUnits(tx.amount, tx.currency);
    const fromBucket = resolveBalanceBucket(pmMap.get(tx.paymentMethodId));

    if (tx.type === 'income') {
      if (fromBucket === 'cash') entry.cashMinor += minor;
      else if (fromBucket === 'bank') entry.bankMinor += minor;
    } else if (tx.type === 'expense') {
      if (fromBucket === 'cash') entry.cashMinor -= minor;
      else if (fromBucket === 'bank') entry.bankMinor -= minor;
    } else if (tx.type === 'transfer') {
      const toBucket = tx.toPaymentMethodId
        ? resolveBalanceBucket(pmMap.get(tx.toPaymentMethodId))
        : null;
      if (fromBucket === 'cash') entry.cashMinor -= minor;
      else if (fromBucket === 'bank') entry.bankMinor -= minor;

      if (toBucket === 'cash') entry.cashMinor += minor;
      else if (toBucket === 'bank') entry.bankMinor += minor;
    }
  }

  const primaryEntry = totalsByCurrency.get(primaryCurrency) ?? { cashMinor: 0, bankMinor: 0 };
  const otherCurrencies: CurrencyMoneyBalance[] = [];

  for (const [currency, entry] of totalsByCurrency.entries()) {
    if (currency === primaryCurrency) continue;
    if (entry.cashMinor === 0 && entry.bankMinor === 0) continue;
    otherCurrencies.push({
      currency,
      cash: fromMinorUnits(entry.cashMinor, currency),
      bank: fromMinorUnits(entry.bankMinor, currency),
      total: fromMinorUnits(entry.cashMinor + entry.bankMinor, currency),
    });
  }

  return {
    cash: fromMinorUnits(primaryEntry.cashMinor, primaryCurrency),
    bank: fromMinorUnits(primaryEntry.bankMinor, primaryCurrency),
    total: fromMinorUnits(primaryEntry.cashMinor + primaryEntry.bankMinor, primaryCurrency),
    otherCurrencies,
  };
}

export function computeDashboardAnalytics(
  allTransactions: Transaction[],
  categories: Category[],
  paymentMethods: PaymentMethod[],
  primaryCurrency: Currency,
  preset: PeriodPreset,
  customRange?: DateRange
): DashboardAnalytics {
  const expenses = allTransactions.filter((t) => t.type === 'expense');
  const incomes = allTransactions.filter((t) => t.type === 'income');
  const moneyBalances = computeMoneyBalances(allTransactions, paymentMethods, primaryCurrency);

  const periodRange = getDateRangeForPreset(preset, customRange);
  const todayRange = getDateRangeForPreset('today');
  const last7Range = getDateRangeForPreset('last7days');
  const monthRange = getDateRangeForPreset('thisMonth');

  const inRange = (tx: Transaction, range: DateRange) =>
    tx.transactionDate >= range.from && tx.transactionDate <= range.to;

  const periodExpenses = expenses.filter((t) => inRange(t, periodRange));
  const periodIncomes = incomes.filter((t) => inRange(t, periodRange));
  const todayExpenses = expenses.filter((t) => inRange(t, todayRange));
  const last7Expenses = expenses.filter((t) => inRange(t, last7Range));
  const monthExpenses = expenses.filter((t) => inRange(t, monthRange));

  const periodPrimary = sumPrimaryCurrency(periodExpenses, primaryCurrency);
  const periodOtherCurrencies = groupOtherCurrencies(periodExpenses, primaryCurrency);

  const periodIncomePrimary = sumPrimaryCurrency(periodIncomes, primaryCurrency);
  const periodIncomeOtherCurrencies = groupOtherCurrencies(periodIncomes, primaryCurrency);

  const periodBalance = subtractExact(
    periodIncomePrimary.total,
    periodPrimary.total,
    primaryCurrency
  );

  // Net cashflow across non-primary currencies present in the selected period
  const periodCashflowAll = summarizeCashflowByCurrency(
    allTransactions.filter((t) => inRange(t, periodRange))
  );
  const periodBalanceOtherCurrencies: CurrencyAmountSummary[] = periodCashflowAll
    .filter((item) => item.currency !== primaryCurrency)
    .map((item) => ({
      currency: item.currency,
      amount: item.net,
      count: item.incomeCount + item.expenseCount,
    }));

  const todayPrimary = sumPrimaryCurrency(todayExpenses, primaryCurrency);
  const last7Primary = sumPrimaryCurrency(last7Expenses, primaryCurrency);
  const monthPrimary = sumPrimaryCurrency(monthExpenses, primaryCurrency);

  const categoryMap = new Map<string, Category>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }

  const categoryBreakdown = buildCategoryBreakdown(
    periodExpenses,
    categoryMap,
    primaryCurrency,
    periodPrimary.total
  );

  const incomeCategoryBreakdown = buildCategoryBreakdown(
    periodIncomes,
    categoryMap,
    primaryCurrency,
    periodIncomePrimary.total
  );

  const dates = enumerateDatesInRange(periodRange.from, periodRange.to, 62);
  const dailySeries = buildDailySeries(dates, periodExpenses, primaryCurrency);
  const dailyIncomeSeries = buildDailySeries(dates, periodIncomes, primaryCurrency);

  const recentTransactions = [...allTransactions]
    .sort((a, b) => {
      if (b.transactionDate !== a.transactionDate) {
        return b.transactionDate.localeCompare(a.transactionDate);
      }
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 6);

  return {
    periodRange,
    moneyBalances,
    periodTotal: periodPrimary.total,
    periodCount: periodExpenses.length,
    periodOtherCurrencies,
    periodIncome: periodIncomePrimary.total,
    periodIncomeCount: periodIncomes.length,
    periodIncomeOtherCurrencies,
    periodBalance,
    periodBalanceOtherCurrencies,
    todayTotal: todayPrimary.total,
    todayCount: todayExpenses.length,
    last7DaysTotal: last7Primary.total,
    last7DaysCount: last7Expenses.length,
    thisMonthTotal: monthPrimary.total,
    thisMonthCount: monthExpenses.length,
    categoryBreakdown,
    incomeCategoryBreakdown,
    dailySeries,
    dailyIncomeSeries,
    recentTransactions,
  };
}

export function filterAndSortTransactions(
  transactions: Transaction[],
  filters: TransactionFilters
): Transaction[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = transactions.filter((tx) => {
    if (filters.type !== 'all' && tx.type !== filters.type) return false;
    if (filters.dateFrom && tx.transactionDate < filters.dateFrom) return false;
    if (filters.dateTo && tx.transactionDate > filters.dateTo) return false;
    if (filters.categoryId && tx.categoryId !== filters.categoryId) return false;
    if (
      filters.paymentMethodId &&
      tx.paymentMethodId !== filters.paymentMethodId &&
      tx.toPaymentMethodId !== filters.paymentMethodId
    ) {
      return false;
    }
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

export function summarizeCashflowByCurrency(
  transactions: Transaction[]
): CurrencyCashflowSummary[] {
  const map = new Map<Currency, { incomes: number[]; expenses: number[] }>();
  for (const tx of transactions) {
    const entry = map.get(tx.currency) ?? { incomes: [], expenses: [] };
    if (tx.type === 'income') {
      entry.incomes.push(tx.amount);
    } else if (tx.type === 'expense') {
      entry.expenses.push(tx.amount);
    }
    map.set(tx.currency, entry);
  }

  const summary: CurrencyCashflowSummary[] = [];
  for (const [currency, entry] of map.entries()) {
    const income = sumExactAmounts(entry.incomes, currency);
    const expense = sumExactAmounts(entry.expenses, currency);
    summary.push({
      currency,
      income,
      expense,
      net: subtractExact(income, expense, currency),
      incomeCount: entry.incomes.length,
      expenseCount: entry.expenses.length,
    });
  }
  return summary;
}
