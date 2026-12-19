import type {
  Category,
  CategoryIconKey,
  Currency,
  FamilyMember,
  Household,
  HouseholdRole,
  HouseholdSettings,
  HouseholdUser,
  Language,
  PaymentMethod,
  PaymentMethodType,
  Profile,
  SubscriptionPlan,
  Transaction,
  TransactionType,
  UserRole,
} from '../types/budget';

// --- Database row types (snake_case, matching Supabase schema) ---

export interface ProfileRow {
  id: string; // UUID
  email: string;
  display_name: string;
  role?: UserRole;
  plan?: SubscriptionPlan;
  subscription_expires_at?: string | null;
  created_at: string;
}

export interface ProfileWriteRow {
  id: string; // UUID
  email: string;
  display_name: string;
  created_at: string;
}

export interface HouseholdRow {
  id: string; // TEXT
  name: string;
  owner_user_id: string; // UUID
  created_at: string;
}

export interface HouseholdUserRow {
  household_id: string; // TEXT
  user_id: string; // UUID
  role: HouseholdRole;
  created_at: string;
}

export interface FamilyMemberRow {
  id: string; // TEXT
  household_id: string; // TEXT
  name: string;
  role: 'owner' | 'member';
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export interface HouseholdSettingsRow {
  household_id: string; // TEXT
  language: Language;
  primary_currency: Currency;
  default_family_member_id: string | null; // TEXT
  updated_at: string;
}

export interface CategoryRow {
  id: string; // TEXT
  household_id: string; // TEXT
  name_ru: string;
  name_vi: string;
  name_en: string;
  color: string;
  icon: string;
  is_active: boolean;
  is_system_default: boolean;
  sort_order: number;
  created_at: string;
}

export interface PaymentMethodRow {
  id: string; // TEXT
  household_id: string; // TEXT
  name: string;
  type: PaymentMethodType;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface TransactionRow {
  id: string; // TEXT
  household_id: string; // TEXT
  type: TransactionType;
  amount: number;
  currency: Currency;
  category_id: string | null; // TEXT (NULL for transfers)
  payment_method_id: string; // TEXT
  to_payment_method_id?: string | null; // TEXT (set for transfers)
  family_member_id: string | null; // TEXT
  transaction_date: string;
  description: string;
  created_at: string;
  updated_at: string;
}

// --- Row -> Domain Mappers ---

export function mapProfileFromRow(row: ProfileRow): Profile {
  const role: UserRole = row.role === 'owner' ? 'owner' : 'user';
  const plan: SubscriptionPlan = row.plan === 'paid' ? 'paid' : 'free';
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role,
    plan,
    subscriptionExpiresAt: row.subscription_expires_at ?? null,
    createdAt: row.created_at,
  };
}

export function mapProfileToWriteRow(profile: {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}): ProfileWriteRow {
  return {
    id: profile.id,
    email: profile.email,
    display_name: profile.displayName,
    created_at: profile.createdAt,
  };
}

export function mapHouseholdFromRow(row: HouseholdRow): Household {
  return {
    id: row.id,
    name: row.name,
    ownerUserId: row.owner_user_id,
    createdAt: row.created_at,
  };
}

export function mapHouseholdToRow(household: Household): HouseholdRow {
  return {
    id: household.id,
    name: household.name,
    owner_user_id: household.ownerUserId,
    created_at: household.createdAt,
  };
}

export function mapHouseholdUserFromRow(row: HouseholdUserRow): HouseholdUser {
  return {
    householdId: row.household_id,
    userId: row.user_id,
    role: row.role,
    createdAt: row.created_at,
  };
}

export function mapHouseholdUserToRow(hu: HouseholdUser): HouseholdUserRow {
  return {
    household_id: hu.householdId,
    user_id: hu.userId,
    role: hu.role,
    created_at: hu.createdAt,
  };
}

export function mapFamilyMemberFromRow(row: FamilyMemberRow): FamilyMember {
  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    role: row.role,
    isDefault: Boolean(row.is_default),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
  };
}

export function mapFamilyMemberToRow(member: FamilyMember): FamilyMemberRow {
  return {
    id: member.id,
    household_id: member.householdId,
    name: member.name,
    role: member.role,
    is_default: Boolean(member.isDefault),
    is_active: Boolean(member.isActive),
    created_at: member.createdAt,
  };
}

export function mapHouseholdSettingsFromRow(row: HouseholdSettingsRow): HouseholdSettings {
  return {
    householdId: row.household_id,
    language: row.language,
    primaryCurrency: row.primary_currency,
    defaultFamilyMemberId: row.default_family_member_id ?? undefined,
    updatedAt: row.updated_at,
  };
}

export function mapHouseholdSettingsToRow(settings: HouseholdSettings): HouseholdSettingsRow {
  return {
    household_id: settings.householdId,
    language: settings.language,
    primary_currency: settings.primaryCurrency,
    default_family_member_id: settings.defaultFamilyMemberId ?? null,
    updated_at: settings.updatedAt,
  };
}

export function mapCategoryFromRow(row: CategoryRow): Category {
  return {
    id: row.id,
    householdId: row.household_id,
    nameRu: row.name_ru,
    nameVi: row.name_vi,
    nameEn: row.name_en,
    color: row.color,
    icon: row.icon as CategoryIconKey,
    isActive: Boolean(row.is_active),
    isSystemDefault: Boolean(row.is_system_default),
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
  };
}

export function mapCategoryToRow(category: Category): CategoryRow {
  return {
    id: category.id,
    household_id: category.householdId,
    name_ru: category.nameRu,
    name_vi: category.nameVi,
    name_en: category.nameEn,
    color: category.color,
    icon: category.icon,
    is_active: Boolean(category.isActive),
    is_system_default: Boolean(category.isSystemDefault),
    sort_order: category.sortOrder,
    created_at: category.createdAt,
  };
}

const DEFAULT_CASH_NAMES = new Set(['Наличные', 'Tiền mặt', 'Cash']);
const DEFAULT_BANK_NAMES = new Set(['bidv', 'банк', 'ngân hàng', 'bank']);

export function mapPaymentMethodFromRow(row: PaymentMethodRow): PaymentMethod {
  const isDefaultCash =
    row.type === 'cash' &&
    (row.id.endsWith('pm_cash') || DEFAULT_CASH_NAMES.has(row.name.trim()));
  const isDefaultBank =
    row.type === 'bank' &&
    DEFAULT_BANK_NAMES.has(row.name.trim().toLowerCase());

  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    i18nKey: isDefaultCash ? 'cash' : isDefaultBank ? 'bank' : undefined,
    type: row.type,
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
  };
}

export function mapPaymentMethodToRow(pm: PaymentMethod): PaymentMethodRow {
  return {
    id: pm.id,
    household_id: pm.householdId,
    name: pm.name,
    type: pm.type,
    is_active: Boolean(pm.isActive),
    sort_order: pm.sortOrder,
    created_at: pm.createdAt,
  };
}

export function mapTransactionFromRow(row: TransactionRow): Transaction {
  return {
    id: row.id,
    householdId: row.household_id,
    type: row.type,
    amount: Number(row.amount),
    currency: row.currency,
    categoryId: row.category_id ?? '',
    paymentMethodId: row.payment_method_id,
    toPaymentMethodId: row.to_payment_method_id ?? undefined,
    familyMemberId: row.family_member_id ?? undefined,
    transactionDate: row.transaction_date,
    description: row.description ?? '',
    isDemo: false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapTransactionToRow(tx: Transaction): TransactionRow {
  const row: TransactionRow = {
    id: tx.id,
    household_id: tx.householdId,
    type: tx.type,
    amount: tx.amount,
    currency: tx.currency,
    category_id: tx.type === 'transfer' ? null : tx.categoryId,
    payment_method_id: tx.paymentMethodId,
    family_member_id: tx.familyMemberId ?? null,
    transaction_date: tx.transactionDate,
    description: tx.description,
    created_at: tx.createdAt,
    updated_at: tx.updatedAt,
  };

  if (tx.type === 'transfer' && tx.toPaymentMethodId) {
    row.to_payment_method_id = tx.toPaymentMethodId;
  }

  return row;
}
