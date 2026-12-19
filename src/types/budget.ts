export type Language = 'ru' | 'vi' | 'en';

export type Currency = 'VND' | 'RUB' | 'USD' | 'EUR';

export type TransactionType = 'expense' | 'income' | 'transfer';

export type PaymentMethodType = 'bank' | 'card' | 'cash' | 'ewallet' | 'other';

export type AppSection =
  | 'dashboard'
  | 'add'
  | 'history'
  | 'categories'
  | 'paymentMethods'
  | 'settings'
  | 'admin';

export type UserRole = 'user' | 'owner';

export type SubscriptionPlan = 'free' | 'paid';

export type AdminSubscriptionState = 'active' | 'expired' | 'free';

export type PeriodPreset =
  | 'today'
  | 'yesterday'
  | 'last7days'
  | 'thisWeek'
  | 'thisMonth'
  | 'prevMonth'
  | 'custom';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role?: UserRole;
  plan?: SubscriptionPlan;
  subscriptionExpiresAt?: string | null;
  createdAt: string;
}

export interface Household {
  id: string;
  name: string;
  ownerUserId: string;
  createdAt: string;
}

export interface FamilyMember {
  id: string;
  householdId: string;
  name: string;
  role: 'owner' | 'member';
  isDefault?: boolean;
  isActive: boolean;
  createdAt: string;
}

export type CategoryIconKey =
  | 'shopping-basket'
  | 'utensils'
  | 'sparkles'
  | 'home'
  | 'zap'
  | 'bike'
  | 'graduation-cap'
  | 'shirt'
  | 'heart-pulse'
  | 'film'
  | 'plane'
  | 'folder'
  | 'coffee'
  | 'smartphone'
  | 'gift'
  | 'wrench'
  | 'banknote'
  | 'briefcase'
  | 'trending-up'
  | 'wallet';

export interface Category {
  id: string;
  householdId: string;
  nameRu: string;
  nameVi: string;
  nameEn: string;
  color: string;
  icon: CategoryIconKey;
  isActive: boolean;
  isSystemDefault?: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface PaymentMethod {
  id: string;
  householdId: string;
  name: string;
  i18nKey?: 'cash' | 'bank';
  type: PaymentMethodType;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface Transaction {
  id: string;
  householdId: string;
  type: TransactionType;
  amount: number;
  currency: Currency;
  categoryId: string;
  paymentMethodId: string;
  toPaymentMethodId?: string;
  familyMemberId?: string;
  transactionDate: string; // YYYY-MM-DD local calendar date
  description: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HouseholdSettings {
  householdId: string;
  language: Language;
  primaryCurrency: Currency;
  defaultFamilyMemberId?: string;
  updatedAt: string;
}

export interface TransactionFilters {
  type: 'all' | TransactionType;
  search: string;
  dateFrom: string;
  dateTo: string;
  categoryId: string; // '' means all
  paymentMethodId: string; // '' means all
  sortBy: 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';
}

export interface BudgetDatabaseState {
  schemaVersion: number;
  user: User;
  household: Household;
  settings: HouseholdSettings;
  familyMembers: FamilyMember[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  transactions: Transaction[];
}

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export type HouseholdRole = 'owner' | 'admin' | 'member';

export interface Profile {
  id: string; // UUID matching auth.users.id
  email: string;
  displayName: string;
  role: UserRole;
  plan: SubscriptionPlan;
  subscriptionExpiresAt: string | null;
  createdAt: string;
}

export interface SubscriptionStatusInfo {
  role: UserRole;
  storedPlan: SubscriptionPlan;
  effectivePlan: SubscriptionPlan;
  isPaidActive: boolean;
  subscriptionExpiresAt: string | null;
  currentMonthKey: string;
  usedThisMonth: number;
  monthlyLimit: number | null;
  remainingThisMonth: number | null;
  canCreateTransaction: boolean;
  serverNow: string;
}

export interface AdminDashboardStats {
  totalUsers: number;
  freeUsers: number;
  paidUsers: number;
  totalTransactions: number;
  currentMonthTransactions: number;
  currentMonthKey: string;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
  role: UserRole;
  storedPlan: SubscriptionPlan;
  effectivePlan: SubscriptionPlan;
  subscriptionExpiresAt: string | null;
  subscriptionStatus: AdminSubscriptionState;
  currentMonthTransactions: number;
  totalTransactions: number;
}

export interface AdminUsersPayload {
  stats: AdminDashboardStats;
  users: AdminUserSummary[];
}

export interface HouseholdUser {
  householdId: string; // TEXT
  userId: string; // UUID
  role: HouseholdRole;
  createdAt: string;
}

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

export interface LocalMigrationSummary {
  hasLocalData: boolean;
  nonDemoTransactionsCount: number;
  demoTransactionsCount: number;
  customCategoriesCount: number;
  customPaymentMethodsCount: number;
  localPrimaryCurrency: Currency;
  localLanguage: Language;
}

