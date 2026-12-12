import { AppShell } from './components/AppShell';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ToastContainer } from './components/ToastContainer';
import { useEasyBudget } from './hooks/useEasyBudget';
import { AddExpensePage } from './pages/AddExpensePage';
import { CategoriesPage } from './pages/CategoriesPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { PaymentMethodsPage } from './pages/PaymentMethodsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  const {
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
    todayISO,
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

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onNavigate={setActiveSection}
        language={language}
        onLanguageChange={setLanguage}
        primaryCurrency={primaryCurrency}
        householdName={db.household.name}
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
            onNavigate={setActiveSection}
            onCategoryClick={openCategoryInHistory}
            onEditTransaction={setEditingTransaction}
            onClearDemo={clearDemoTransactions}
            onOpenDateInHistory={(date) => {
              setHistoryFilters({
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
            onResetFilters={resetHistoryFilters}
            onEditTransaction={setEditingTransaction}
            onDeleteTransaction={deleteExpense}
            onExportCsv={exportCsv}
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
            dict={dict}
            onLanguageChange={setLanguage}
            onCurrencyChange={setPrimaryCurrency}
            onHouseholdNameSave={updateHouseholdName}
            onAddFamilyMember={addFamilyMember}
            onNavigate={setActiveSection}
            onExportAllCsv={() => exportCsv(db.transactions)}
            onClearDemo={clearDemoTransactions}
            onRestoreDemo={restoreDemoTransactions}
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
