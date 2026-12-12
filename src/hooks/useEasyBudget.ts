import { useCallback, useEffect, useMemo, useState } from 'react';
import { getDictionary, resolveCategoryName, resolvePaymentMethodName } from '../i18n';
import {
  budgetService,
  type CategoryInput,
  type CreateExpenseInput,
  type PaymentMethodInput,
  type UpdateExpenseInput,
} from '../services/budgetService';
import type {
  AppSection,
  BudgetDatabaseState,
  Category,
  Currency,
  Language,
  PaymentMethod,
  PeriodPreset,
  ToastMessage,
  Transaction,
  TransactionFilters,
} from '../types/budget';
import { computeDashboardAnalytics, filterAndSortTransactions } from '../utils/analytics';
import { exportTransactionsToCsv } from '../utils/csvExport';
import { getDateRangeForPreset, getTodayISO, type DateRange } from '../utils/dates';

export function useEasyBudget() {
  const [db, setDb] = useState<BudgetDatabaseState>(() => budgetService.load());
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Dashboard period state
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('thisMonth');
  const [customRange, setCustomRange] = useState<DateRange>(() =>
    getDateRangeForPreset('thisMonth')
  );

  // History filters state
  const [historyFilters, setHistoryFilters] = useState<TransactionFilters>({
    search: '',
    dateFrom: '',
    dateTo: '',
    categoryId: '',
    paymentMethodId: '',
    sortBy: 'date-desc',
  });

  // Editing transaction modal state
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const language = db.settings.language;
  const primaryCurrency = db.settings.primaryCurrency;
  const dict = useMemo(() => getDictionary(language), [language]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const pushToast = useCallback((text: string, kind: ToastMessage['kind'] = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const setLanguage = useCallback(
    (nextLang: Language) => {
      setDb((prev) => budgetService.setLanguage(prev, nextLang));
      const nextDict = getDictionary(nextLang);
      pushToast(nextDict.settingsPage.toasts.languageSaved, 'info');
    },
    [pushToast]
  );

  const setPrimaryCurrency = useCallback(
    (currency: Currency) => {
      setDb((prev) => budgetService.setPrimaryCurrency(prev, currency));
      pushToast(dict.settingsPage.toasts.currencySaved, 'info');
    },
    [dict.settingsPage.toasts.currencySaved, pushToast]
  );

  const updateHouseholdName = useCallback(
    (name: string) => {
      setDb((prev) => budgetService.updateHouseholdName(prev, name));
      pushToast(dict.settingsPage.toasts.householdSaved, 'success');
    },
    [dict.settingsPage.toasts.householdSaved, pushToast]
  );

  const addFamilyMember = useCallback(
    (name: string) => {
      setDb((prev) => budgetService.addFamilyMember(prev, name));
      pushToast(dict.settingsPage.toasts.memberAdded, 'success');
    },
    [dict.settingsPage.toasts.memberAdded, pushToast]
  );

  const addExpense = useCallback(
    (input: CreateExpenseInput) => {
      setDb((prev) => budgetService.addExpense(prev, input));
      pushToast(dict.expenseForm.toasts.created, 'success');
    },
    [dict.expenseForm.toasts.created, pushToast]
  );

  const updateExpense = useCallback(
    (input: UpdateExpenseInput) => {
      setDb((prev) => budgetService.updateExpense(prev, input));
      setEditingTransaction(null);
      pushToast(dict.expenseForm.toasts.updated, 'success');
    },
    [dict.expenseForm.toasts.updated, pushToast]
  );

  const deleteExpense = useCallback(
    (transactionId: string) => {
      setDb((prev) => budgetService.deleteExpense(prev, transactionId));
      pushToast(dict.expenseForm.toasts.deleted, 'info');
    },
    [dict.expenseForm.toasts.deleted, pushToast]
  );

  const addCategory = useCallback(
    (input: CategoryInput) => {
      setDb((prev) => budgetService.addCategory(prev, input));
      pushToast(dict.categoriesPage.toasts.added, 'success');
    },
    [dict.categoriesPage.toasts.added, pushToast]
  );

  const updateCategory = useCallback(
    (categoryId: string, input: CategoryInput) => {
      setDb((prev) => budgetService.updateCategory(prev, categoryId, input));
      pushToast(dict.categoriesPage.toasts.updated, 'success');
    },
    [dict.categoriesPage.toasts.updated, pushToast]
  );

  const toggleCategoryActive = useCallback(
    (category: Category) => {
      setDb((prev) => budgetService.toggleCategoryActive(prev, category.id));
      pushToast(
        category.isActive
          ? dict.categoriesPage.toasts.disabled
          : dict.categoriesPage.toasts.enabled,
        'info'
      );
    },
    [dict.categoriesPage.toasts.disabled, dict.categoriesPage.toasts.enabled, pushToast]
  );

  const addPaymentMethod = useCallback(
    (input: PaymentMethodInput) => {
      setDb((prev) => budgetService.addPaymentMethod(prev, input));
      pushToast(dict.paymentMethodsPage.toasts.added, 'success');
    },
    [dict.paymentMethodsPage.toasts.added, pushToast]
  );

  const updatePaymentMethod = useCallback(
    (id: string, input: PaymentMethodInput) => {
      setDb((prev) => budgetService.updatePaymentMethod(prev, id, input));
      pushToast(dict.paymentMethodsPage.toasts.updated, 'success');
    },
    [dict.paymentMethodsPage.toasts.updated, pushToast]
  );

  const togglePaymentMethodActive = useCallback(
    (pm: PaymentMethod) => {
      setDb((prev) => budgetService.togglePaymentMethodActive(prev, pm.id));
      pushToast(
        pm.isActive
          ? dict.paymentMethodsPage.toasts.disabled
          : dict.paymentMethodsPage.toasts.enabled,
        'info'
      );
    },
    [dict.paymentMethodsPage.toasts.disabled, dict.paymentMethodsPage.toasts.enabled, pushToast]
  );

  const clearDemoTransactions = useCallback(() => {
    setDb((prev) => budgetService.clearDemoTransactions(prev));
    pushToast(dict.settingsPage.toasts.demoCleared, 'info');
  }, [dict.settingsPage.toasts.demoCleared, pushToast]);

  const restoreDemoTransactions = useCallback(() => {
    setDb((prev) => budgetService.restoreDemoTransactions(prev));
    pushToast(dict.settingsPage.toasts.demoRestored, 'success');
  }, [dict.settingsPage.toasts.demoRestored, pushToast]);

  const hasDemoTransactions = useMemo(
    () => db.transactions.some((tx) => tx.isDemo),
    [db.transactions]
  );

  const activeCategories = useMemo(
    () =>
      [...db.categories]
        .filter((c) => c.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [db.categories]
  );

  const allCategoriesSorted = useMemo(
    () => [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [db.categories]
  );

  const activePaymentMethods = useMemo(
    () =>
      [...db.paymentMethods]
        .filter((pm) => pm.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [db.paymentMethods]
  );

  const allPaymentMethodsSorted = useMemo(
    () => [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder),
    [db.paymentMethods]
  );

  const dashboardAnalytics = useMemo(
    () =>
      computeDashboardAnalytics(
        db.transactions,
        db.categories,
        primaryCurrency,
        periodPreset,
        customRange
      ),
    [db.transactions, db.categories, primaryCurrency, periodPreset, customRange]
  );

  const filteredTransactions = useMemo(
    () => filterAndSortTransactions(db.transactions, historyFilters),
    [db.transactions, historyFilters]
  );

  const openCategoryInHistory = useCallback(
    (categoryId: string, range?: DateRange) => {
      setHistoryFilters({
        search: '',
        dateFrom: range?.from ?? '',
        dateTo: range?.to ?? '',
        categoryId,
        paymentMethodId: '',
        sortBy: 'date-desc',
      });
      setActiveSection('history');
    },
    []
  );

  const resetHistoryFilters = useCallback(() => {
    setHistoryFilters({
      search: '',
      dateFrom: '',
      dateTo: '',
      categoryId: '',
      paymentMethodId: '',
      sortBy: 'date-desc',
    });
  }, []);

  const exportCsv = useCallback(
    (rows: Transaction[]) => {
      if (rows.length === 0) {
        pushToast(dict.history.nothingToExportToast, 'error');
        return;
      }
      exportTransactionsToCsv(
        rows,
        db.categories,
        db.paymentMethods,
        language,
        dict.csvHeaders,
        resolveCategoryName,
        resolvePaymentMethodName
      );
      pushToast(dict.history.csvExportedToast, 'success');
    },
    [
      db.categories,
      db.paymentMethods,
      dict.csvHeaders,
      dict.history.csvExportedToast,
      dict.history.nothingToExportToast,
      language,
      pushToast,
    ]
  );

  return {
    db,
    dict,
    language,
    primaryCurrency,
    activeSection,
    setActiveSection,
    toasts,
    dismissToast,
    periodPreset,
    setPeriodPreset,
    customRange,
    setCustomRange,
    historyFilters,
    setHistoryFilters,
    resetHistoryFilters,
    editingTransaction,
    setEditingTransaction,
    hasDemoTransactions,
    activeCategories,
    allCategoriesSorted,
    activePaymentMethods,
    allPaymentMethodsSorted,
    dashboardAnalytics,
    filteredTransactions,
    todayISO: getTodayISO(),
    setLanguage,
    setPrimaryCurrency,
    updateHouseholdName,
    addFamilyMember,
    addExpense,
    updateExpense,
    deleteExpense,
    addCategory,
    updateCategory,
    toggleCategoryActive,
    addPaymentMethod,
    updatePaymentMethod,
    togglePaymentMethodActive,
    clearDemoTransactions,
    restoreDemoTransactions,
    openCategoryInHistory,
    exportCsv,
  };
}
