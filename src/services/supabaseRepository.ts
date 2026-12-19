import { requireSupabaseClient } from '../lib/supabase';
import type {
  Category,
  Currency,
  FamilyMember,
  Household,
  HouseholdSettings,
  HouseholdUser,
  Language,
  PaymentMethod,
  Profile,
  SubscriptionStatusInfo,
  Transaction,
} from '../types/budget';
import { buildFallbackSubscriptionStatus } from '../utils/planQuota';
import {
  mapCategoryFromRow,
  mapCategoryToRow,
  mapFamilyMemberFromRow,
  mapFamilyMemberToRow,
  mapHouseholdFromRow,
  mapHouseholdSettingsFromRow,
  mapHouseholdSettingsToRow,
  mapHouseholdToRow,
  mapHouseholdUserFromRow,
  mapHouseholdUserToRow,
  mapPaymentMethodFromRow,
  mapPaymentMethodToRow,
  mapProfileFromRow,
  mapProfileToWriteRow,
  mapTransactionFromRow,
  mapTransactionToRow,
  type CategoryRow,
  type FamilyMemberRow,
  type HouseholdRow,
  type HouseholdSettingsRow,
  type HouseholdUserRow,
  type PaymentMethodRow,
  type ProfileRow,
  type TransactionRow,
} from './supabaseMappers';

export interface HouseholdBundle {
  household: Household;
  settings: HouseholdSettings;
  familyMembers: FamilyMember[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  transactions: Transaction[];
}

export class SupabaseBudgetRepository {
  // --- Profiles ---

  async getProfile(userId: string): Promise<Profile | null> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle<ProfileRow>();

    if (error) throw error;
    return data ? mapProfileFromRow(data) : null;
  }

  async upsertProfile(profile: {
    id: string;
    email: string;
    displayName: string;
    createdAt: string;
  }): Promise<Profile> {
    const client = requireSupabaseClient();
    const row = mapProfileToWriteRow(profile);
    const { data, error } = await client
      .from('profiles')
      .upsert(row, { onConflict: 'id' })
      .select('*')
      .single<ProfileRow>();

    if (error) throw error;
    return mapProfileFromRow(data);
  }

  async getMySubscriptionStatus(fallbackProfile?: Profile): Promise<SubscriptionStatusInfo> {
    const client = requireSupabaseClient();
    const { data, error } = await client.rpc('get_my_subscription_status');

    if (error) {
      const code = (error as { code?: string }).code;
      const msg = error.message ?? '';
      const isMissingRpc =
        code === '42883' ||
        code === 'PGRST202' ||
        /could not find the function|function .* does not exist/i.test(msg);

      if (isMissingRpc && fallbackProfile) {
        return buildFallbackSubscriptionStatus(fallbackProfile, 0);
      }
      throw error;
    }

    const payload = data as SubscriptionStatusInfo | null;
    if (!payload) {
      return buildFallbackSubscriptionStatus(
        fallbackProfile ?? { role: 'user', plan: 'free', subscriptionExpiresAt: null },
        0
      );
    }
    return payload;
  }

  // --- Households & Membership ---

  async listUserMemberships(userId: string): Promise<HouseholdUser[]> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('household_users')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .returns<HouseholdUserRow[]>();

    if (error) throw error;
    return (data ?? []).map(mapHouseholdUserFromRow);
  }

  async getHouseholdById(householdId: string): Promise<Household | null> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('households')
      .select('*')
      .eq('id', householdId)
      .maybeSingle<HouseholdRow>();

    if (error) throw error;
    return data ? mapHouseholdFromRow(data) : null;
  }

  /**
   * Insert household without .select() so RLS SELECT policies relying on
   * household_users do not block initial bootstrap before membership exists.
   */
  async insertHousehold(household: Household): Promise<void> {
    const client = requireSupabaseClient();
    const row = mapHouseholdToRow(household);
    const { error } = await client.from('households').insert(row);
    if (error) throw error;
  }

  async insertHouseholdUser(membership: HouseholdUser): Promise<void> {
    const client = requireSupabaseClient();
    const row = mapHouseholdUserToRow(membership);
    const { error } = await client.from('household_users').insert(row);
    if (error) throw error;
  }

  async updateHouseholdName(householdId: string, name: string): Promise<Household> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('households')
      .update({ name: name.trim() })
      .eq('id', householdId)
      .select('*')
      .single<HouseholdRow>();

    if (error) throw error;
    return mapHouseholdFromRow(data);
  }

  // --- Household Settings ---

  async getHouseholdSettings(householdId: string): Promise<HouseholdSettings | null> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('household_settings')
      .select('*')
      .eq('household_id', householdId)
      .maybeSingle<HouseholdSettingsRow>();

    if (error) throw error;
    return data ? mapHouseholdSettingsFromRow(data) : null;
  }

  async upsertHouseholdSettings(settings: HouseholdSettings): Promise<HouseholdSettings> {
    const client = requireSupabaseClient();
    const row = mapHouseholdSettingsToRow(settings);
    const { data, error } = await client
      .from('household_settings')
      .upsert(row, { onConflict: 'household_id' })
      .select('*')
      .single<HouseholdSettingsRow>();

    if (error) throw error;
    return mapHouseholdSettingsFromRow(data);
  }

  async updateHouseholdSettings(
    householdId: string,
    patch: Partial<{
      language: Language;
      primaryCurrency: Currency;
      defaultFamilyMemberId: string | null;
    }>
  ): Promise<HouseholdSettings> {
    const client = requireSupabaseClient();
    const dbPatch: Partial<HouseholdSettingsRow> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.language !== undefined) dbPatch.language = patch.language;
    if (patch.primaryCurrency !== undefined) dbPatch.primary_currency = patch.primaryCurrency;
    if (patch.defaultFamilyMemberId !== undefined) {
      dbPatch.default_family_member_id = patch.defaultFamilyMemberId;
    }

    const { data, error } = await client
      .from('household_settings')
      .update(dbPatch)
      .eq('household_id', householdId)
      .select('*')
      .single<HouseholdSettingsRow>();

    if (error) throw error;
    return mapHouseholdSettingsFromRow(data);
  }

  // --- Family Members ---

  async listFamilyMembers(householdId: string): Promise<FamilyMember[]> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('family_members')
      .select('*')
      .eq('household_id', householdId)
      .order('created_at', { ascending: true })
      .returns<FamilyMemberRow[]>();

    if (error) throw error;
    return (data ?? []).map(mapFamilyMemberFromRow);
  }

  async createFamilyMember(member: FamilyMember): Promise<FamilyMember> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('family_members')
      .insert(mapFamilyMemberToRow(member))
      .select('*')
      .single<FamilyMemberRow>();

    if (error) throw error;
    return mapFamilyMemberFromRow(data);
  }

  async createFamilyMembersBatch(members: FamilyMember[]): Promise<void> {
    if (members.length === 0) return;
    const client = requireSupabaseClient();
    const { error } = await client
      .from('family_members')
      .insert(members.map(mapFamilyMemberToRow));
    if (error) throw error;
  }

  // --- Categories ---

  async listCategories(householdId: string): Promise<Category[]> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('categories')
      .select('*')
      .eq('household_id', householdId)
      .order('sort_order', { ascending: true })
      .returns<CategoryRow[]>();

    if (error) throw error;
    return (data ?? []).map(mapCategoryFromRow);
  }

  async createCategory(category: Category): Promise<Category> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('categories')
      .insert(mapCategoryToRow(category))
      .select('*')
      .single<CategoryRow>();

    if (error) throw error;
    return mapCategoryFromRow(data);
  }

  async createCategoriesBatch(categories: Category[]): Promise<void> {
    if (categories.length === 0) return;
    const client = requireSupabaseClient();
    const { error } = await client
      .from('categories')
      .insert(categories.map(mapCategoryToRow));
    if (error) throw error;
  }

  async updateCategory(
    householdId: string,
    categoryId: string,
    patch: Partial<{
      nameRu: string;
      nameVi: string;
      nameEn: string;
      color: string;
      icon: Category['icon'];
      isActive: boolean;
      sortOrder: number;
    }>
  ): Promise<Category> {
    const client = requireSupabaseClient();
    const dbPatch: Partial<CategoryRow> = {};
    if (patch.nameRu !== undefined) dbPatch.name_ru = patch.nameRu;
    if (patch.nameVi !== undefined) dbPatch.name_vi = patch.nameVi;
    if (patch.nameEn !== undefined) dbPatch.name_en = patch.nameEn;
    if (patch.color !== undefined) dbPatch.color = patch.color;
    if (patch.icon !== undefined) dbPatch.icon = patch.icon;
    if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
    if (patch.sortOrder !== undefined) dbPatch.sort_order = patch.sortOrder;

    const { data, error } = await client
      .from('categories')
      .update(dbPatch)
      .eq('household_id', householdId)
      .eq('id', categoryId)
      .select('*')
      .single<CategoryRow>();

    if (error) throw error;
    return mapCategoryFromRow(data);
  }

  // --- Payment Methods ---

  async listPaymentMethods(householdId: string): Promise<PaymentMethod[]> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('payment_methods')
      .select('*')
      .eq('household_id', householdId)
      .order('sort_order', { ascending: true })
      .returns<PaymentMethodRow[]>();

    if (error) throw error;
    return (data ?? []).map(mapPaymentMethodFromRow);
  }

  async createPaymentMethod(method: PaymentMethod): Promise<PaymentMethod> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('payment_methods')
      .insert(mapPaymentMethodToRow(method))
      .select('*')
      .single<PaymentMethodRow>();

    if (error) throw error;
    return mapPaymentMethodFromRow(data);
  }

  async createPaymentMethodsBatch(methods: PaymentMethod[]): Promise<void> {
    if (methods.length === 0) return;
    const client = requireSupabaseClient();
    const { error } = await client
      .from('payment_methods')
      .insert(methods.map(mapPaymentMethodToRow));
    if (error) throw error;
  }

  async updatePaymentMethod(
    householdId: string,
    paymentMethodId: string,
    patch: Partial<{
      name: string;
      type: PaymentMethod['type'];
      isActive: boolean;
      sortOrder: number;
    }>
  ): Promise<PaymentMethod> {
    const client = requireSupabaseClient();
    const dbPatch: Partial<PaymentMethodRow> = {};
    if (patch.name !== undefined) dbPatch.name = patch.name;
    if (patch.type !== undefined) dbPatch.type = patch.type;
    if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
    if (patch.sortOrder !== undefined) dbPatch.sort_order = patch.sortOrder;

    const { data, error } = await client
      .from('payment_methods')
      .update(dbPatch)
      .eq('household_id', householdId)
      .eq('id', paymentMethodId)
      .select('*')
      .single<PaymentMethodRow>();

    if (error) throw error;
    return mapPaymentMethodFromRow(data);
  }

  // --- Transactions ---

  async listTransactions(householdId: string): Promise<Transaction[]> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('transactions')
      .select('*')
      .eq('household_id', householdId)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .returns<TransactionRow[]>();

    if (error) throw error;
    return (data ?? []).map(mapTransactionFromRow);
  }

  async createTransaction(tx: Transaction): Promise<Transaction> {
    const client = requireSupabaseClient();
    const { data, error } = await client
      .from('transactions')
      .insert(mapTransactionToRow(tx))
      .select('*')
      .single<TransactionRow>();

    if (error) throw error;
    return mapTransactionFromRow(data);
  }

  async createTransactionsBatch(transactions: Transaction[]): Promise<void> {
    if (transactions.length === 0) return;
    const client = requireSupabaseClient();
    const { error } = await client
      .from('transactions')
      .insert(transactions.map(mapTransactionToRow));
    if (error) throw error;
  }

  async updateTransaction(
    householdId: string,
    transactionId: string,
    patch: Partial<{
      type: Transaction['type'];
      amount: number;
      transactionDate: string;
      categoryId: string | null;
      paymentMethodId: string;
      toPaymentMethodId: string | null;
      familyMemberId: string | null;
      description: string;
      updatedAt: string;
    }>
  ): Promise<Transaction> {
    const client = requireSupabaseClient();
    const dbPatch: Partial<TransactionRow> = {
      updated_at: patch.updatedAt ?? new Date().toISOString(),
    };
    if (patch.type !== undefined) dbPatch.type = patch.type;
    if (patch.amount !== undefined) dbPatch.amount = patch.amount;
    if (patch.transactionDate !== undefined) dbPatch.transaction_date = patch.transactionDate;
    if (patch.categoryId !== undefined) dbPatch.category_id = patch.categoryId;
    if (patch.paymentMethodId !== undefined) dbPatch.payment_method_id = patch.paymentMethodId;
    if (patch.toPaymentMethodId !== undefined) {
      dbPatch.to_payment_method_id = patch.toPaymentMethodId;
    }
    if (patch.familyMemberId !== undefined) dbPatch.family_member_id = patch.familyMemberId;
    if (patch.description !== undefined) dbPatch.description = patch.description;

    const { data, error } = await client
      .from('transactions')
      .update(dbPatch)
      .eq('household_id', householdId)
      .eq('id', transactionId)
      .select('*')
      .single<TransactionRow>();

    if (error) throw error;
    return mapTransactionFromRow(data);
  }

  async deleteTransaction(householdId: string, transactionId: string): Promise<void> {
    const client = requireSupabaseClient();
    const { error } = await client
      .from('transactions')
      .delete()
      .eq('household_id', householdId)
      .eq('id', transactionId);

    if (error) throw error;
  }

  // --- Full Household Bundle Loader ---

  async loadHouseholdBundle(householdId: string): Promise<HouseholdBundle> {
    const [household, settings, familyMembers, categories, paymentMethods, transactions] =
      await Promise.all([
        this.getHouseholdById(householdId),
        this.getHouseholdSettings(householdId),
        this.listFamilyMembers(householdId),
        this.listCategories(householdId),
        this.listPaymentMethods(householdId),
        this.listTransactions(householdId),
      ]);

    if (!household) {
      throw new Error(`Household ${householdId} not found or access denied`);
    }

    const resolvedSettings: HouseholdSettings = settings ?? {
      householdId,
      language: 'ru',
      primaryCurrency: 'VND',
      defaultFamilyMemberId: familyMembers[0]?.id,
      updatedAt: new Date().toISOString(),
    };

    return {
      household,
      settings: resolvedSettings,
      familyMembers,
      categories,
      paymentMethods,
      transactions,
    };
  }
}

export const supabaseRepository = new SupabaseBudgetRepository();
