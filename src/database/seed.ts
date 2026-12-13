import type {
  BudgetDatabaseState,
  Category,
  FamilyMember,
  Household,
  HouseholdSettings,
  PaymentMethod,
  Transaction,
  User,
} from '../types/budget';

const DEFAULT_HOUSEHOLD_ID = 'hh_primary';
const DEFAULT_USER_ID = 'usr_local_owner';

function formatLocalISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysAgoISO(daysAgo: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  return formatLocalISODate(dt);
}

export function createDefaultCategories(
  householdId = DEFAULT_HOUSEHOLD_ID,
  scopeIdsByHousehold = false
): Category[] {
  const now = new Date().toISOString();
  const prefix = scopeIdsByHousehold ? `${householdId}_` : '';
  const items: Array<Omit<Category, 'householdId' | 'createdAt' | 'isActive' | 'isSystemDefault'>> = [
    {
      id: `${prefix}cat_groceries`,
      nameRu: 'Продукты',
      nameVi: 'Thực phẩm',
      nameEn: 'Groceries',
      color: '#059669',
      icon: 'shopping-basket',
      sortOrder: 1,
    },
    {
      id: `${prefix}cat_dining`,
      nameRu: 'Кафе и рестораны',
      nameVi: 'Nhà hàng & Quán ăn',
      nameEn: 'Cafes & Restaurants',
      color: '#D97706',
      icon: 'utensils',
      sortOrder: 2,
    },
    {
      id: `${prefix}cat_household_chem`,
      nameRu: 'Бытовая химия',
      nameVi: 'Hóa mỹ phẩm gia đình',
      nameEn: 'Household Supplies',
      color: '#0284C7',
      icon: 'sparkles',
      sortOrder: 3,
    },
    {
      id: `${prefix}cat_rent`,
      nameRu: 'Аренда жилья',
      nameVi: 'Thuê nhà',
      nameEn: 'Housing Rent',
      color: '#4F46E5',
      icon: 'home',
      sortOrder: 4,
    },
    {
      id: `${prefix}cat_utilities`,
      nameRu: 'Коммунальные услуги',
      nameVi: 'Điện, nước & Tiện ích',
      nameEn: 'Utilities',
      color: '#0D9488',
      icon: 'zap',
      sortOrder: 5,
    },
    {
      id: `${prefix}cat_transport`,
      nameRu: 'Транспорт',
      nameVi: 'Đi lại & Xăng xe',
      nameEn: 'Transport',
      color: '#2563EB',
      icon: 'bike',
      sortOrder: 6,
    },
    {
      id: `${prefix}cat_kids_edu`,
      nameRu: 'Дети и образование',
      nameVi: 'Con cái & Giáo dục',
      nameEn: 'Kids & Education',
      color: '#7C3AED',
      icon: 'graduation-cap',
      sortOrder: 7,
    },
    {
      id: `${prefix}cat_clothing`,
      nameRu: 'Одежда и обувь',
      nameVi: 'Quần áo & Giày dép',
      nameEn: 'Clothing & Footwear',
      color: '#DB2777',
      icon: 'shirt',
      sortOrder: 8,
    },
    {
      id: `${prefix}cat_health`,
      nameRu: 'Медицина',
      nameVi: 'Y tế & Sức khỏe',
      nameEn: 'Healthcare',
      color: '#DC2626',
      icon: 'heart-pulse',
      sortOrder: 9,
    },
    {
      id: `${prefix}cat_entertainment`,
      nameRu: 'Развлечения',
      nameVi: 'Giải trí',
      nameEn: 'Entertainment',
      color: '#EA580C',
      icon: 'film',
      sortOrder: 10,
    },
    {
      id: `${prefix}cat_travel`,
      nameRu: 'Путешествия',
      nameVi: 'Du lịch',
      nameEn: 'Travel',
      color: '#0891B2',
      icon: 'plane',
      sortOrder: 11,
    },
    {
      id: `${prefix}cat_other`,
      nameRu: 'Прочее',
      nameVi: 'Chi phí khác',
      nameEn: 'Other',
      color: '#64748B',
      icon: 'folder',
      sortOrder: 12,
    },
  ];

  const defaultExpenseCategories = items.map((item) => ({
    ...item,
    householdId,
    isActive: true,
    isSystemDefault: true,
    createdAt: now,
  }));

  return [
    ...defaultExpenseCategories,
    ...createDefaultIncomeCategories(householdId, scopeIdsByHousehold),
  ];
}

export function createDefaultIncomeCategories(
  householdId = DEFAULT_HOUSEHOLD_ID,
  scopeIdsByHousehold = false
): Category[] {
  const now = new Date().toISOString();
  const prefix = scopeIdsByHousehold ? `${householdId}_` : '';
  const items: Array<Omit<Category, 'householdId' | 'createdAt' | 'isActive' | 'isSystemDefault'>> = [
    {
      id: `${prefix}cat_salary`,
      nameRu: 'Зарплата',
      nameVi: 'Lương',
      nameEn: 'Salary',
      color: '#059669',
      icon: 'banknote',
      sortOrder: 13,
    },
    {
      id: `${prefix}cat_freelance`,
      nameRu: 'Фриланс',
      nameVi: 'Freelance',
      nameEn: 'Freelance',
      color: '#0284C7',
      icon: 'briefcase',
      sortOrder: 14,
    },
    {
      id: `${prefix}cat_business`,
      nameRu: 'Бизнес',
      nameVi: 'Kinh doanh',
      nameEn: 'Business',
      color: '#0D9488',
      icon: 'trending-up',
      sortOrder: 15,
    },
    {
      id: `${prefix}cat_other_income`,
      nameRu: 'Прочие поступления',
      nameVi: 'Thu nhập khác',
      nameEn: 'Other Income',
      color: '#16A34A',
      icon: 'wallet',
      sortOrder: 16,
    },
  ];

  return items.map((item) => ({
    ...item,
    householdId,
    isActive: true,
    isSystemDefault: true,
    createdAt: now,
  }));
}

export function createDefaultPaymentMethods(
  householdId = DEFAULT_HOUSEHOLD_ID,
  scopeIdsByHousehold = false
): PaymentMethod[] {
  const now = new Date().toISOString();
  const prefix = scopeIdsByHousehold ? `${householdId}_` : '';
  return [
    {
      id: `${prefix}pm_bidv`,
      householdId,
      name: 'Банк',
      i18nKey: 'bank',
      type: 'bank',
      isActive: true,
      sortOrder: 1,
      createdAt: now,
    },
    {
      id: `${prefix}pm_cash`,
      householdId,
      name: 'Наличные',
      i18nKey: 'cash',
      type: 'cash',
      isActive: true,
      sortOrder: 2,
      createdAt: now,
    },
  ];
}

export function createDefaultFamilyMembers(
  householdId = DEFAULT_HOUSEHOLD_ID,
  scopeIdsByHousehold = false,
  ownerName = 'Семья'
): FamilyMember[] {
  const now = new Date().toISOString();
  const prefix = scopeIdsByHousehold ? `${householdId}_` : '';
  return [
    {
      id: `${prefix}fm_family`,
      householdId,
      name: ownerName,
      role: 'owner',
      isDefault: true,
      isActive: true,
      createdAt: now,
    },
  ];
}

export function createSampleTransactions(householdId = DEFAULT_HOUSEHOLD_ID): Transaction[] {
  const now = new Date().toISOString();
  const samples: Array<{
    id: string;
    amount: number;
    categoryId: string;
    paymentMethodId: string;
    daysAgo: number;
    description: string;
  }> = [
    {
      id: 'tx_demo_1',
      amount: 280000,
      categoryId: 'cat_groceries',
      paymentMethodId: 'pm_bidv',
      daysAgo: 0,
      description: 'Помидоры, перец, мясо',
    },
    {
      id: 'tx_demo_2',
      amount: 70000,
      categoryId: 'cat_transport',
      paymentMethodId: 'pm_cash',
      daysAgo: 0,
      description: 'Заправка мотобайка',
    },
    {
      id: 'tx_demo_3',
      amount: 150000,
      categoryId: 'cat_household_chem',
      paymentMethodId: 'pm_bidv',
      daysAgo: 1,
      description: 'Средство для стирки и губки',
    },
    {
      id: 'tx_demo_4',
      amount: 195000,
      categoryId: 'cat_dining',
      paymentMethodId: 'pm_cash',
      daysAgo: 2,
      description: 'Обед и кофе',
    },
    {
      id: 'tx_demo_5',
      amount: 420000,
      categoryId: 'cat_groceries',
      paymentMethodId: 'pm_bidv',
      daysAgo: 4,
      description: 'Овощи, фрукты, молоко',
    },
    {
      id: 'tx_demo_6',
      amount: 850000,
      categoryId: 'cat_utilities',
      paymentMethodId: 'pm_bidv',
      daysAgo: 5,
      description: 'Электричество и интернет',
    },
    {
      id: 'tx_demo_7',
      amount: 310000,
      categoryId: 'cat_health',
      paymentMethodId: 'pm_bidv',
      daysAgo: 6,
      description: 'Аптека, витамины',
    },
  ];

  return samples.map((s) => ({
    id: s.id,
    householdId,
    type: 'expense',
    amount: s.amount,
    currency: 'VND',
    categoryId: s.categoryId,
    paymentMethodId: s.paymentMethodId,
    familyMemberId: 'fm_family',
    transactionDate: daysAgoISO(s.daysAgo),
    description: s.description,
    isDemo: true,
    createdAt: now,
    updatedAt: now,
  }));
}

export function createInitialDatabaseState(includeSamples = true): BudgetDatabaseState {
  const now = new Date().toISOString();

  const user: User = {
    id: DEFAULT_USER_ID,
    email: 'local@easybudget.app',
    displayName: 'Local Owner',
    createdAt: now,
  };

  const household: Household = {
    id: DEFAULT_HOUSEHOLD_ID,
    name: 'Основной кабинет',
    ownerUserId: DEFAULT_USER_ID,
    createdAt: now,
  };

  const settings: HouseholdSettings = {
    householdId: DEFAULT_HOUSEHOLD_ID,
    language: 'ru',
    primaryCurrency: 'VND',
    defaultFamilyMemberId: 'fm_family',
    updatedAt: now,
  };

  return {
    schemaVersion: 1,
    user,
    household,
    settings,
    familyMembers: createDefaultFamilyMembers(DEFAULT_HOUSEHOLD_ID),
    categories: createDefaultCategories(DEFAULT_HOUSEHOLD_ID),
    paymentMethods: createDefaultPaymentMethods(DEFAULT_HOUSEHOLD_ID),
    transactions: includeSamples ? createSampleTransactions(DEFAULT_HOUSEHOLD_ID) : [],
  };
}
