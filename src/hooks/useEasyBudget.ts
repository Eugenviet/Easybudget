import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { getDictionary, resolveCategoryName, resolvePaymentMethodName } from '../i18n';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  getCurrentSession,
  getSavedUiLanguage,
  onAuthStateChange,
  saveUiLanguage,
  signOut as authSignOut,
} from '../services/authService';
import {
  budgetService,
  cloudBudgetService,
  CloudOperationError,
  type CategoryInput,
  type CreateExpenseInput,
  type PaymentMethodInput,
  type UpdateExpenseInput,
} from '../services/budgetService';
import {
  ensureUserHouseholdInitialized,
  HouseholdBootstrapError,
  type BootstrapResult,
} from '../services/householdBootstrapService';
import type {
  AppSection,
  AuthStatus,
  BudgetDatabaseState,
  Category,
  Currency,
  Language,
  PaymentMethod,
  PeriodPreset,
  SubscriptionStatusInfo,
  ToastMessage,
  Transaction,
  TransactionFilters,
  TransactionType,
} from '../types/budget';
import { supabaseRepository } from '../services/supabaseRepository';
import { computeDashboardAnalytics, filterAndSortTransactions } from '../utils/analytics';
import { exportTransactionsToCsv } from '../utils/csvExport';
import { getDateRangeForPreset, getTodayISO, type DateRange } from '../utils/dates';

export interface BootstrapDiagnostic {
  message: string;
  step?: string;
  code?: string;
  isRlsError?: boolean;
  sourceFile: string;
}

function bootstrapResultToDatabaseState(result: BootstrapResult): BudgetDatabaseState {
  return {
    schemaVersion: 1,
    user: result.profile,
    household: result.household,
    settings: result.settings,
    familyMembers: result.familyMembers,
    categories: result.categories,
    paymentMethods: result.paymentMethods,
    transactions: result.transactions,
  };
}

export function useEasyBudget() {
  const supabaseConfigured = isSupabaseConfigured();

  const [uiLanguage, setUiLanguage] = useState<Language>(() => getSavedUiLanguage());
  const [authStatus, setAuthStatus] = useState<AuthStatus>(() =>
    supabaseConfigured ? 'loading' : 'unauthenticated'
  );
  const [db, setDb] = useState<BudgetDatabaseState | null>(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatusInfo | null>(
    null
  );
  const [sessionUserEmail, setSessionUserEmail] = useState<string>('');
  const [bootstrapError, setBootstrapError] = useState<BootstrapDiagnostic | null>(null);

  const [activeSection, setActiveSectionState] = useState<AppSection>('dashboard');
  const [addInitialType, setAddInitialType] = useState<TransactionType>('expense');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Dashboard period state
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('thisMonth');
  const [customRange, setCustomRange] = useState<DateRange>(() =>
    getDateRangeForPreset('thisMonth')
  );

  // History filters state
  const [historyFilters, setHistoryFilters] = useState<TransactionFilters>({
    type: 'all',
    search: '',
    dateFrom: '',
    dateTo: '',
    categoryId: '',
    paymentMethodId: '',
    sortBy: 'date-desc',
  });

  // Editing transaction modal state
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  // Guard refs to prevent duplicate bootstrap / duplicate mutation calls
  const loadedUserIdRef = useRef<string | null>(null);
  const pendingOperationsRef = useRef<Set<string>>(new Set());
  const dbRef = useRef<BudgetDatabaseState | null>(null);
  dbRef.current = db;

  const language: Language = db?.settings.language ?? uiLanguage;
  const primaryCurrency: Currency = db?.settings.primaryCurrency ?? 'VND';
  const dict = useMemo(() => getDictionary(language), [language]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const pushToast = useCallback((text: string, kind: ToastMessage['kind'] = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const isOwner = db?.user.role === 'owner' || subscriptionStatus?.role === 'owner';

  const setActiveSection = useCallback(
    (section: AppSection) => {
      if (section === 'admin' && !isOwner) {
        setActiveSectionState('dashboard');
        return;
      }
      setActiveSectionState(section);
    },
    [isOwner]
  );

  const applyBootstrapResult = useCallback((result: BootstrapResult) => {
    const nextState = bootstrapResultToDatabaseState(result);
    loadedUserIdRef.current = result.profile.id;
    setDb(nextState);
    setSubscriptionStatus(result.subscriptionStatus);
    setSessionUserEmail(result.profile.email);
    setUiLanguage(result.settings.language);
    saveUiLanguage(result.settings.language);
    setBootstrapError(null);
    setAuthStatus('authenticated');
  }, []);

  const clearAuthenticatedMemory = useCallback(() => {
    loadedUserIdRef.current = null;
    setDb(null);
    setSubscriptionStatus(null);
    setSessionUserEmail('');
    setBootstrapError(null);
    setEditingTransaction(null);
    setActiveSectionState('dashboard');
    setAuthStatus('unauthenticated');
  }, []);

  const hydrateFromAuthUser = useCallback(
    async (authUser: SupabaseAuthUser) => {
      setAuthStatus('loading');
      setBootstrapError(null);
      try {
        const result = await ensureUserHouseholdInitialized(authUser, getSavedUiLanguage());
        applyBootstrapResult(result);
      } catch (err) {
        if (err instanceof HouseholdBootstrapError) {
          console.error('[EasyBudget bootstrap error]', {
            step: err.step,
            householdId: err.householdId,
            code: err.supabaseCode,
            isRlsError: err.isRlsError,
            details: err.supabaseDetails,
            hint: err.supabaseHint,
            message: err.message,
          });
          setBootstrapError({
            message: err.message,
            step: err.step,
            code: err.supabaseCode,
            isRlsError: err.isRlsError,
            sourceFile: 'src/services/householdBootstrapService.ts',
          });
        } else {
          const msg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
          console.error('[EasyBudget bootstrap error]', err);
          setBootstrapError({
            message: msg,
            sourceFile: 'src/services/householdBootstrapService.ts',
          });
        }
        setDb(null);
        setAuthStatus('authenticated');
      }
    },
    [applyBootstrapResult]
  );

  // Restore session on startup and subscribe to auth state changes
  useEffect(() => {
    if (!supabaseConfigured) {
      setAuthStatus('unauthenticated');
      return;
    }

    let isMounted = true;

    getCurrentSession()
      .then((session) => {
        if (!isMounted) return;
        if (session?.user) {
          if (loadedUserIdRef.current !== session.user.id) {
            void hydrateFromAuthUser(session.user);
          }
        } else {
          clearAuthenticatedMemory();
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[EasyBudget getCurrentSession error]', err);
        clearAuthenticatedMemory();
      });

    const unsubscribe = onAuthStateChange((event, session) => {
      if (!isMounted) return;

      if (event === 'SIGNED_OUT' || !session?.user) {
        clearAuthenticatedMemory();
        return;
      }

      if (event === 'TOKEN_REFRESHED' && loadedUserIdRef.current === session.user.id) {
        return;
      }

      if (loadedUserIdRef.current !== session.user.id) {
        void hydrateFromAuthUser(session.user);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [supabaseConfigured, clearAuthenticatedMemory, hydrateFromAuthUser]);

  const handleAuthenticatedFromAuthPage = useCallback(
    (result: BootstrapResult) => {
      applyBootstrapResult(result);
    },
    [applyBootstrapResult]
  );

  const retryBootstrap = useCallback(async () => {
    if (!supabaseConfigured) return;
    try {
      const session = await getCurrentSession();
      if (!session?.user) {
        clearAuthenticatedMemory();
        return;
      }
      loadedUserIdRef.current = null;
      await hydrateFromAuthUser(session.user);
    } catch (err) {
      console.error('[EasyBudget retryBootstrap error]', err);
    }
  }, [supabaseConfigured, clearAuthenticatedMemory, hydrateFromAuthUser]);

  const signOut = useCallback(async () => {
    try {
      await authSignOut();
      clearAuthenticatedMemory();
      pushToast(dict.settingsPage.toasts.signedOut, 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : dict.common.operationFailed;
      pushToast(msg, 'error');
    }
  }, [clearAuthenticatedMemory, dict.common.operationFailed, dict.settingsPage.toasts.signedOut, pushToast]);

  const setPreLoginLanguage = useCallback((nextLang: Language) => {
    setUiLanguage(nextLang);
    saveUiLanguage(nextLang);
  }, []);

  const runCloudMutation = useCallback(
    async (
      opKey: string,
      executor: (current: BudgetDatabaseState) => Promise<BudgetDatabaseState>,
      onSuccessToast?: (nextState: BudgetDatabaseState) => string
    ): Promise<boolean> => {
      const current = dbRef.current;
      if (!current) return false;
      if (pendingOperationsRef.current.has(opKey)) {
        return false;
      }

      pendingOperationsRef.current.add(opKey);
      try {
        const nextState = await executor(current);
        setDb(nextState);
        if (onSuccessToast) {
          pushToast(onSuccessToast(nextState), 'success');
        }
        return true;
      } catch (err) {
        if (err instanceof CloudOperationError) {
          console.error('[EasyBudget cloud mutation error]', {
            operation: err.operation,
            sourceFile: err.sourceFile,
            code: err.code,
            isRlsError: err.isRlsError,
            isPlanLimitError: err.isPlanLimitError,
            message: err.message,
          });
          if (err.isPlanLimitError) {
            pushToast(dict.plan.limitReachedToast, 'error');
            return false;
          }
          if (err.isTransferMigrationError) {
            pushToast(dict.expenseForm.errors.transferMigrationRequired, 'error');
            return false;
          }
          const prefix = err.isRlsError ? `${dict.auth.rlsErrorHint} ` : '';
          pushToast(
            `${prefix}[${err.operation} · ${err.sourceFile}] ${err.message}`,
            'error'
          );
        } else {
          const msg = err instanceof Error ? err.message : dict.common.operationFailed;
          console.error('[EasyBudget mutation error]', err);
          pushToast(msg, 'error');
        }
        return false;
      } finally {
        pendingOperationsRef.current.delete(opKey);
      }
    },
    [
      dict.auth.rlsErrorHint,
      dict.common.operationFailed,
      dict.expenseForm.errors.transferMigrationRequired,
      dict.plan.limitReachedToast,
      pushToast,
    ]
  );

  const refreshSubscriptionStatus = useCallback(async () => {
    const currentDb = dbRef.current;
    if (!currentDb || !supabaseConfigured) return;
    try {
      const freshStatus = await supabaseRepository.getMySubscriptionStatus({
        id: currentDb.user.id,
        email: currentDb.user.email,
        displayName: currentDb.user.displayName,
        role: currentDb.user.role ?? 'user',
        plan: currentDb.user.plan ?? 'free',
        subscriptionExpiresAt: currentDb.user.subscriptionExpiresAt ?? null,
        createdAt: currentDb.user.createdAt,
      });
      setSubscriptionStatus(freshStatus);
      setDb((prev) =>
        prev
          ? {
              ...prev,
              user: {
                ...prev.user,
                role: freshStatus.role,
                plan: freshStatus.storedPlan,
                subscriptionExpiresAt: freshStatus.subscriptionExpiresAt,
              },
            }
          : prev
      );
    } catch (err) {
      console.error('[EasyBudget refreshSubscriptionStatus error]', err);
    }
  }, [supabaseConfigured]);

  const setLanguage = useCallback(
    async (nextLang: Language): Promise<boolean> => {
      const ok = await runCloudMutation(
        'settings:language',
        (current) => cloudBudgetService.setLanguage(current, nextLang)
      );
      if (ok) {
        setUiLanguage(nextLang);
        saveUiLanguage(nextLang);
        const nextDict = getDictionary(nextLang);
        pushToast(nextDict.settingsPage.toasts.languageSaved, 'info');
      }
      return ok;
    },
    [pushToast, runCloudMutation]
  );

  const setPrimaryCurrency = useCallback(
    async (currency: Currency): Promise<boolean> => {
      return runCloudMutation(
        'settings:currency',
        (current) => cloudBudgetService.setPrimaryCurrency(current, currency),
        () => dict.settingsPage.toasts.currencySaved
      );
    },
    [dict.settingsPage.toasts.currencySaved, runCloudMutation]
  );

  const updateHouseholdName = useCallback(
    async (name: string): Promise<boolean> => {
      return runCloudMutation(
        'household:name',
        (current) => cloudBudgetService.updateHouseholdName(current, name),
        () => dict.settingsPage.toasts.householdSaved
      );
    },
    [dict.settingsPage.toasts.householdSaved, runCloudMutation]
  );

  const addFamilyMember = useCallback(
    async (name: string): Promise<boolean> => {
      return runCloudMutation(
        'familyMember:add',
        (current) => cloudBudgetService.addFamilyMember(current, name),
        () => dict.settingsPage.toasts.memberAdded
      );
    },
    [dict.settingsPage.toasts.memberAdded, runCloudMutation]
  );

  const addExpense = useCallback(
    async (input: CreateExpenseInput): Promise<boolean> => {
      const txType = input.type ?? 'expense';
      const ok = await runCloudMutation(
        'tx:add',
        (current) => cloudBudgetService.addExpense(current, input),
        () =>
          txType === 'income'
            ? dict.expenseForm.toasts.createdIncome
            : txType === 'transfer'
              ? dict.expenseForm.toasts.createdTransfer
              : dict.expenseForm.toasts.created
      );
      void refreshSubscriptionStatus();
      return ok;
    },
    [
      dict.expenseForm.toasts.created,
      dict.expenseForm.toasts.createdIncome,
      dict.expenseForm.toasts.createdTransfer,
      refreshSubscriptionStatus,
      runCloudMutation,
    ]
  );

  const updateExpense = useCallback(
    async (input: UpdateExpenseInput): Promise<boolean> => {
      const target = dbRef.current?.transactions.find((t) => t.id === input.id);
      const txType = input.type ?? target?.type ?? 'expense';
      const ok = await runCloudMutation(
        `tx:update:${input.id}`,
        (current) => cloudBudgetService.updateExpense(current, input),
        () =>
          txType === 'income'
            ? dict.expenseForm.toasts.updatedIncome
            : txType === 'transfer'
              ? dict.expenseForm.toasts.updatedTransfer
              : dict.expenseForm.toasts.updated
      );
      if (ok) {
        setEditingTransaction(null);
      }
      return ok;
    },
    [
      dict.expenseForm.toasts.updated,
      dict.expenseForm.toasts.updatedIncome,
      dict.expenseForm.toasts.updatedTransfer,
      runCloudMutation,
    ]
  );

  const deleteExpense = useCallback(
    async (transactionId: string): Promise<boolean> => {
      const target = dbRef.current?.transactions.find((t) => t.id === transactionId);
      const txType = target?.type ?? 'expense';
      return runCloudMutation(
        `tx:delete:${transactionId}`,
        (current) => cloudBudgetService.deleteExpense(current, transactionId),
        () =>
          txType === 'income'
            ? dict.expenseForm.toasts.deletedIncome
            : txType === 'transfer'
              ? dict.expenseForm.toasts.deletedTransfer
              : dict.expenseForm.toasts.deleted
      );
    },
    [
      dict.expenseForm.toasts.deleted,
      dict.expenseForm.toasts.deletedIncome,
      dict.expenseForm.toasts.deletedTransfer,
      runCloudMutation,
    ]
  );

  const addCategory = useCallback(
    async (input: CategoryInput): Promise<boolean> => {
      return runCloudMutation(
        'cat:add',
        (current) => cloudBudgetService.addCategory(current, input),
        () => dict.categoriesPage.toasts.added
      );
    },
    [dict.categoriesPage.toasts.added, runCloudMutation]
  );

  const updateCategory = useCallback(
    async (categoryId: string, input: CategoryInput): Promise<boolean> => {
      return runCloudMutation(
        `cat:update:${categoryId}`,
        (current) => cloudBudgetService.updateCategory(current, categoryId, input),
        () => dict.categoriesPage.toasts.updated
      );
    },
    [dict.categoriesPage.toasts.updated, runCloudMutation]
  );

  const toggleCategoryActive = useCallback(
    async (category: Category): Promise<void> => {
      await runCloudMutation(
        `cat:toggle:${category.id}`,
        (current) => cloudBudgetService.toggleCategoryActive(current, category.id),
        () =>
          category.isActive
            ? dict.categoriesPage.toasts.disabled
            : dict.categoriesPage.toasts.enabled
      );
    },
    [dict.categoriesPage.toasts.disabled, dict.categoriesPage.toasts.enabled, runCloudMutation]
  );

  const addPaymentMethod = useCallback(
    async (input: PaymentMethodInput): Promise<boolean> => {
      return runCloudMutation(
        'pm:add',
        (current) => cloudBudgetService.addPaymentMethod(current, input),
        () => dict.paymentMethodsPage.toasts.added
      );
    },
    [dict.paymentMethodsPage.toasts.added, runCloudMutation]
  );

  const updatePaymentMethod = useCallback(
    async (id: string, input: PaymentMethodInput): Promise<boolean> => {
      return runCloudMutation(
        `pm:update:${id}`,
        (current) => cloudBudgetService.updatePaymentMethod(current, id, input),
        () => dict.paymentMethodsPage.toasts.updated
      );
    },
    [dict.paymentMethodsPage.toasts.updated, runCloudMutation]
  );

  const togglePaymentMethodActive = useCallback(
    async (pm: PaymentMethod): Promise<void> => {
      await runCloudMutation(
        `pm:toggle:${pm.id}`,
        (current) => cloudBudgetService.togglePaymentMethodActive(current, pm.id),
        () =>
          pm.isActive
            ? dict.paymentMethodsPage.toasts.disabled
            : dict.paymentMethodsPage.toasts.enabled
      );
    },
    [dict.paymentMethodsPage.toasts.disabled, dict.paymentMethodsPage.toasts.enabled, runCloudMutation]
  );

  // Kept for backward interface compatibility when local backup is inspected
  const clearDemoTransactions = useCallback(() => {
    setDb((prev) => (prev ? budgetService.clearDemoTransactions(prev) : prev));
    pushToast(dict.settingsPage.toasts.demoCleared, 'info');
  }, [dict.settingsPage.toasts.demoCleared, pushToast]);

  const restoreDemoTransactions = useCallback(() => {
    setDb((prev) => (prev ? budgetService.restoreDemoTransactions(prev) : prev));
    pushToast(dict.settingsPage.toasts.demoRestored, 'success');
  }, [dict.settingsPage.toasts.demoRestored, pushToast]);

  const hasDemoTransactions = useMemo(
    () => (db?.transactions ?? []).some((tx) => tx.isDemo),
    [db?.transactions]
  );

  const activeCategories = useMemo(
    () =>
      [...(db?.categories ?? [])]
        .filter((c) => c.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [db?.categories]
  );

  const allCategoriesSorted = useMemo(
    () => [...(db?.categories ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [db?.categories]
  );

  const activePaymentMethods = useMemo(
    () =>
      [...(db?.paymentMethods ?? [])]
        .filter((pm) => pm.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [db?.paymentMethods]
  );

  const allPaymentMethodsSorted = useMemo(
    () => [...(db?.paymentMethods ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [db?.paymentMethods]
  );

  const dashboardAnalytics = useMemo(
    () =>
      computeDashboardAnalytics(
        db?.transactions ?? [],
        db?.categories ?? [],
        db?.paymentMethods ?? [],
        primaryCurrency,
        periodPreset,
        customRange
      ),
    [db?.transactions, db?.categories, db?.paymentMethods, primaryCurrency, periodPreset, customRange]
  );

  const filteredTransactions = useMemo(
    () => filterAndSortTransactions(db?.transactions ?? [], historyFilters),
    [db?.transactions, historyFilters]
  );

  const openCategoryInHistory = useCallback(
    (categoryId: string, range?: DateRange, txType: 'all' | TransactionType = 'all') => {
      setHistoryFilters({
        type: txType,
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
      type: 'all',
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
        db?.categories ?? [],
        db?.paymentMethods ?? [],
        language,
        dict.csvHeaders,
        dict.transactionTypes,
        resolveCategoryName,
        resolvePaymentMethodName
      );
      pushToast(dict.history.csvExportedToast, 'success');
    },
    [
      db?.categories,
      db?.paymentMethods,
      dict.csvHeaders,
      dict.history.csvExportedToast,
      dict.history.nothingToExportToast,
      dict.transactionTypes,
      language,
      pushToast,
    ]
  );

  return {
    supabaseConfigured,
    authStatus,
    sessionUserEmail,
    bootstrapError,
    db,
    subscriptionStatus,
    isOwner,
    dict,
    language,
    primaryCurrency,
    activeSection,
    setActiveSection,
    addInitialType,
    setAddInitialType,
    toasts,
    pushToast,
    dismissToast,
    refreshSubscriptionStatus,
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
    setPreLoginLanguage,
    handleAuthenticatedFromAuthPage,
    retryBootstrap,
    signOut,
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
