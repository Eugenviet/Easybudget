import type { Currency, PaymentMethodType, PeriodPreset } from '../types/budget';

export interface TranslationDictionary {
  app: {
    name: string;
    subtitle: string;
    primaryCurrencyLabel: string;
  };
  nav: {
    dashboard: string;
    addExpense: string;
    history: string;
    categories: string;
    paymentMethods: string;
    settings: string;
    quickAdd: string;
  };
  periods: Record<PeriodPreset, string>;
  currencies: Record<Currency, { code: Currency; label: string }>;
  paymentMethodTypes: Record<PaymentMethodType, string>;
  common: {
    save: string;
    cancel: string;
    edit: string;
    delete: string;
    confirm: string;
    add: string;
    enable: string;
    disable: string;
    active: string;
    disabled: string;
    all: string;
    search: string;
    resetFilters: string;
    exportCsv: string;
    close: string;
    optional: string;
    operationsCount: string;
    noDescription: string;
    unknownCategory: string;
    unknownPaymentMethod: string;
    cashDefaultName: string;
    demoTag: string;
    saving: string;
    operationFailed: string;
  };
  dashboard: {
    title: string;
    periodTotal: string;
    todayTotal: string;
    last7DaysTotal: string;
    thisMonthTotal: string;
    customFrom: string;
    customTo: string;
    dailyChartTitle: string;
    dailyChartSubtitle: string;
    categoryBreakdownTitle: string;
    categoryBreakdownHint: string;
    recentTransactionsTitle: string;
    viewAllHistory: string;
    noExpensesPeriod: string;
    emptyStateTitle: string;
    emptyStateDescription: string;
    emptyStateAction: string;
    demoBannerText: string;
    clearDemoButton: string;
    otherCurrenciesNote: string;
    tooltipDay: string;
  };
  expenseForm: {
    addTitle: string;
    addSubtitle: string;
    editTitle: string;
    amountLabel: string;
    amountPlaceholder: string;
    dateLabel: string;
    categoryLabel: string;
    paymentMethodLabel: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    saveButton: string;
    saveAndAddAnother: string;
    updateButton: string;
    noActiveCategories: string;
    noActivePaymentMethods: string;
    errors: {
      invalidAmount: string;
      requiredDate: string;
      requiredCategory: string;
      requiredPaymentMethod: string;
    };
    toasts: {
      created: string;
      updated: string;
      deleted: string;
    };
  };
  history: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    filterCategory: string;
    filterPaymentMethod: string;
    filterDateFrom: string;
    filterDateTo: string;
    sortLabel: string;
    sortOptions: {
      'date-desc': string;
      'date-asc': string;
      'amount-desc': string;
      'amount-asc': string;
    };
    filteredTotalLabel: string;
    filteredCountLabel: string;
    tableHeaders: {
      date: string;
      category: string;
      description: string;
      paymentMethod: string;
      amount: string;
      actions: string;
    };
    emptyFilteredTitle: string;
    emptyFilteredDescription: string;
    deleteConfirmTitle: string;
    deleteConfirmMessage: string;
    csvExportedToast: string;
    nothingToExportToast: string;
  };
  categoriesPage: {
    title: string;
    subtitle: string;
    addButton: string;
    editTitle: string;
    addTitle: string;
    nameRuLabel: string;
    nameViLabel: string;
    nameEnLabel: string;
    namePlaceholder: string;
    colorLabel: string;
    iconLabel: string;
    systemLabel: string;
    customLabel: string;
    historicalNote: string;
    errors: {
      atLeastOneName: string;
    };
    toasts: {
      added: string;
      updated: string;
      enabled: string;
      disabled: string;
    };
  };
  paymentMethodsPage: {
    title: string;
    subtitle: string;
    addButton: string;
    addTitle: string;
    editTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    typeLabel: string;
    errors: {
      requiredName: string;
    };
    toasts: {
      added: string;
      updated: string;
      enabled: string;
      disabled: string;
    };
  };
  settingsPage: {
    title: string;
    subtitle: string;
    languageSectionTitle: string;
    languageSectionDesc: string;
    currencySectionTitle: string;
    currencySectionDesc: string;
    currencyNoRecalcNote: string;
    householdSectionTitle: string;
    householdNameLabel: string;
    householdSaveButton: string;
    familyMembersTitle: string;
    familyMembersDesc: string;
    addMemberPlaceholder: string;
    addMemberButton: string;
    dictionariesSectionTitle: string;
    manageCategoriesLink: string;
    managePaymentMethodsLink: string;
    exportSectionTitle: string;
    exportSectionDesc: string;
    exportAllCsvButton: string;
    storageSectionTitle: string;
    storageLocalNotice: string;
    storageCloudNotice: string;
    accountSectionTitle: string;
    accountEmailLabel: string;
    clearDemoAction: string;
    loadDemoAction: string;
    toasts: {
      languageSaved: string;
      currencySaved: string;
      householdSaved: string;
      memberAdded: string;
      demoCleared: string;
      demoRestored: string;
      signedOut: string;
    };
  };
  csvHeaders: {
    date: string;
    amount: string;
    currency: string;
    category: string;
    paymentMethod: string;
    description: string;
  };
  auth: {
    signInTab: string;
    signUpTab: string;
    signInTitle: string;
    signUpTitle: string;
    subtitle: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    signInButton: string;
    signUpButton: string;
    signingIn: string;
    signingUp: string;
    emailConfirmationTitle: string;
    emailConfirmationMessage: string;
    backToSignIn: string;
    signOutButton: string;
    sessionRestoring: string;
    notConfiguredNotice: string;
    bootstrapErrorTitle: string;
    retryButton: string;
    rlsErrorHint: string;
    errors: {
      invalidEmail: string;
      passwordTooShort: string;
      invalidCredentials: string;
      emailNotConfirmed: string;
      userAlreadyRegistered: string;
      genericAuthError: string;
      bootstrapFailed: string;
    };
  };
}

