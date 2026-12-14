import { AlertCircle, LogOut, RefreshCw, Wallet } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ToastContainer } from './components/ToastContainer';
import { useEasyBudget } from './hooks/useEasyBudget';
import { AddExpensePage } from './pages/AddExpensePage';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { PaymentMethodsPage } from './pages/PaymentMethodsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  const {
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
    editingTransaction,
    setEditingTransaction,
    hasDemoTransactions,
    activeCategories,
    allCategoriesSorted,
    activePaymentMethods,
    allPaymentMethodsSorted,
    dashboardAnalytics,
    filteredTransactions,
    todayISO,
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
  } = useEasyBudget();

  // 1. Session restoration / household loading screen (never show empty workspace prematurely)
  if (authStatus === 'loading') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white">
          <Wallet size={22} />
        </div>
        <p className="mt-4 text-sm font-medium text-slate-600">
          {dict.auth.sessionRestoring}
        </p>
      </div>
    );
  }

  // 2. Unauthenticated or Supabase env vars missing -> render AuthPage cleanly
  if (authStatus === 'unauthenticated') {
    return (
      <>
        <AuthPage
          language={language}
          onLanguageChange={setPreLoginLanguage}
          onAuthenticated={handleAuthenticatedFromAuthPage}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 3. Authenticated, but household bootstrap failed (e.g. RLS 42501 or network error)
  if (!db) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertCircle size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-semibold text-slate-900">
                {dict.auth.bootstrapErrorTitle}
              </h1>
              {bootstrapError && (
                <div className="mt-2 space-y-1.5 text-xs text-slate-600">
                  <p className="font-medium text-red-700">{bootstrapError.message}</p>
                  {bootstrapError.isRlsError && (
                    <p className="text-slate-600">{dict.auth.rlsErrorHint}</p>
                  )}
                  <p className="font-mono-tabular text-[11px] text-slate-400">
                    {[
                      bootstrapError.step ? `step=${bootstrapError.step}` : '',
                      bootstrapError.code ? `code=${bootstrapError.code}` : '',
                      `file=${bootstrapError.sourceFile}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={signOut}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut size={15} />
              <span>{dict.auth.signOutButton}</span>
            </button>
            <button
              type="button"
              onClick={retryBootstrap}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <RefreshCw size={15} />
              <span>{dict.auth.retryButton}</span>
            </button>
          </div>
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const handleNavigate = (section: Parameters<typeof setActiveSection>[0]) => {
    if (section === 'history') {
      setHistoryFilters((prev) => ({
        ...prev,
        type: 'all',
        dateFrom: '',
        dateTo: '',
        categoryId: '',
        paymentMethodId: '',
      }));
    }
    setActiveSection(section);
  };

  // 4. Authenticated & household loaded -> render full EasyBudget workspace
  return (
    <>
      <AppShell
        activeSection={activeSection}
        onNavigate={handleNavigate}
        language={language}
        onLanguageChange={setLanguage}
        primaryCurrency={primaryCurrency}
        householdName={db.household.name}
        userEmail={sessionUserEmail}
        isOwner={isOwner}
        onSignOut={signOut}
        dict={dict}
      >
        {activeSection === 'dashboard' && (
          <DashboardPage
            analytics={dashboardAnalytics}
            categories={db.categories}
            paymentMethods={db.paymentMethods}
            primaryCurrency={primaryCurrency}
            language={language}
            periodPreset={periodPreset}
            customRange={customRange}
            hasDemoTransactions={hasDemoTransactions}
            totalTransactionsCount={db.transactions.length}
            dict={dict}
            onPeriodChange={setPeriodPreset}
            onCustomRangeChange={setCustomRange}
            onNavigate={handleNavigate}
            onCategoryClick={openCategoryInHistory}
            onEditTransaction={setEditingTransaction}
            onClearDemo={clearDemoTransactions}
            onOpenDateInHistory={(date, txType = 'all') => {
              setHistoryFilters({
                type: txType,
                search: '',
                dateFrom: date,
                dateTo: date,
                categoryId: '',
                paymentMethodId: '',
                sortBy: 'date-desc',
              });
              setActiveSection('history');
            }}
          />
        )}

        {activeSection === 'add' && (
          <AddExpensePage
            categories={activeCategories}
            paymentMethods={activePaymentMethods}
            primaryCurrency={primaryCurrency}
            todayISO={todayISO}
            language={language}
            subscriptionStatus={subscriptionStatus}
            dict={dict}
            onSaveExpense={addExpense}
            onNavigate={setActiveSection}
          />
        )}

        {activeSection === 'history' && (
          <HistoryPage
            transactions={filteredTransactions}
            categories={db.categories}
            paymentMethods={db.paymentMethods}
            filters={historyFilters}
            language={language}
            dict={dict}
            onFiltersChange={setHistoryFilters}
            onEditTransaction={setEditingTransaction}
            onDeleteTransaction={deleteExpense}
          />
        )}

        {activeSection === 'categories' && (
          <CategoriesPage
            categories={allCategoriesSorted}
            language={language}
            dict={dict}
            onAddCategory={addCategory}
            onUpdateCategory={updateCategory}
            onToggleActive={toggleCategoryActive}
            onNavigate={setActiveSection}
          />
        )}

        {activeSection === 'paymentMethods' && (
          <PaymentMethodsPage
            paymentMethods={allPaymentMethodsSorted}
            language={language}
            dict={dict}
            onAdd={addPaymentMethod}
            onUpdate={updatePaymentMethod}
            onToggleActive={togglePaymentMethodActive}
            onNavigate={setActiveSection}
          />
        )}

        {activeSection === 'settings' && (
          <SettingsPage
            language={language}
            primaryCurrency={primaryCurrency}
            householdName={db.household.name}
            familyMembers={db.familyMembers}
            hasDemoTransactions={hasDemoTransactions}
            totalTransactionsCount={db.transactions.length}
            userEmail={sessionUserEmail}
            isCloudMode={supabaseConfigured}
            isOwner={isOwner}
            subscriptionStatus={subscriptionStatus}
            dict={dict}
            onLanguageChange={setLanguage}
            onCurrencyChange={setPrimaryCurrency}
            onHouseholdNameSave={updateHouseholdName}
            onAddFamilyMember={addFamilyMember}
            onNavigate={setActiveSection}
            onExportAllCsv={() => exportCsv(db.transactions)}
            onClearDemo={clearDemoTransactions}
            onRestoreDemo={restoreDemoTransactions}
            onSignOut={signOut}
          />
        )}

        {activeSection === 'admin' && isOwner && (
          <AdminPage
            currentUserId={db.user.id}
            language={language}
            dict={dict}
            onNotify={pushToast}
            onOwnSubscriptionChanged={refreshSubscriptionStatus}
          />
        )}
      </AppShell>

      <ExpenseFormModal
        transaction={editingTransaction}
        categories={db.categories}
        paymentMethods={db.paymentMethods}
        language={language}
        dict={dict}
        onSave={updateExpense}
        onClose={() => setEditingTransaction(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
