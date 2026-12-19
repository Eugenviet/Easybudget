import {
  createDefaultCategories,
  createDefaultPaymentMethods,
  createSampleTransactions,
} from '../database/seed';
import type {
  BudgetDatabaseState,
  Category,
  CategoryIconKey,
  Currency,
  FamilyMember,
  Language,
  PaymentMethod,
  PaymentMethodType,
  Transaction,
  TransactionType,
} from '../types/budget';
import { activeStorageAdapter, type BudgetStorageAdapter } from './storageAdapter';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export interface CreateExpenseInput {
  type?: TransactionType;
  amount: number;
  transactionDate: string;
  categoryId: string;
  paymentMethodId: string;
  toPaymentMethodId?: string;
  description?: string;
  familyMemberId?: string;
}

export interface UpdateExpenseInput extends CreateExpenseInput {
  id: string;
}

export interface CategoryInput {
  nameRu: string;
  nameVi: string;
  nameEn: string;
  color: string;
  icon: CategoryIconKey;
}

export interface PaymentMethodInput {
  name: string;
  type: PaymentMethodType;
}

export class BudgetService {
  private adapter: BudgetStorageAdapter;

  constructor(adapter: BudgetStorageAdapter = activeStorageAdapter) {
    this.adapter = adapter;
  }

  getStorageMode() {
    return this.adapter.mode;
  }

  load(): BudgetDatabaseState {
    return this.adapter.loadState();
  }

  private persist(state: BudgetDatabaseState): BudgetDatabaseState {
    this.adapter.saveState(state);
    return state;
  }

  private assertHouseholdAccess(state: BudgetDatabaseState, householdId: string) {
    if (state.household.id !== householdId) {
      throw new Error('Unauthorized household access');
    }
  }

  addExpense(state: BudgetDatabaseState, input: CreateExpenseInput): BudgetDatabaseState {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);

    const now = new Date().toISOString();
    const txType = input.type ?? 'expense';
    const tx: Transaction = {
      id: generateId('tx'),
      householdId,
      type: txType,
      amount: input.amount,
      currency: state.settings.primaryCurrency,
      categoryId: txType === 'transfer' ? '' : input.categoryId,
      paymentMethodId: input.paymentMethodId,
      toPaymentMethodId: txType === 'transfer' ? input.toPaymentMethodId : undefined,
      familyMemberId: input.familyMemberId || state.settings.defaultFamilyMemberId,
      transactionDate: input.transactionDate,
      description: (input.description ?? '').trim(),
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    return this.persist({
      ...state,
      transactions: [tx, ...state.transactions],
    });
  }

  updateExpense(state: BudgetDatabaseState, input: UpdateExpenseInput): BudgetDatabaseState {
    this.assertHouseholdAccess(state, state.household.id);
    const now = new Date().toISOString();

    const updatedTransactions = state.transactions.map((tx) => {
      if (tx.id !== input.id || tx.householdId !== state.household.id) {
        return tx;
      }
      const nextType = input.type ?? tx.type;
      return {
        ...tx,
        type: nextType,
        amount: input.amount,
        transactionDate: input.transactionDate,
        categoryId: nextType === 'transfer' ? '' : input.categoryId,
        paymentMethodId: input.paymentMethodId,
        toPaymentMethodId:
          nextType === 'transfer' ? (input.toPaymentMethodId ?? tx.toPaymentMethodId) : undefined,
        familyMemberId: input.familyMemberId ?? tx.familyMemberId,
        description: (input.description ?? '').trim(),
        isDemo: false,
        updatedAt: now,
      };
    });

    return this.persist({
      ...state,
      transactions: updatedTransactions,
    });
  }

  deleteExpense(state: BudgetDatabaseState, transactionId: string): BudgetDatabaseState {
    this.assertHouseholdAccess(state, state.household.id);
    return this.persist({
      ...state,
      transactions: state.transactions.filter(
        (tx) => !(tx.id === transactionId && tx.householdId === state.household.id)
      ),
    });
  }

  addCategory(state: BudgetDatabaseState, input: CategoryInput): BudgetDatabaseState {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);
    const now = new Date().toISOString();
    const maxOrder = state.categories.reduce((max, c) => Math.max(max, c.sortOrder), 0);

    const newCat: Category = {
      id: generateId('cat'),
      householdId,
      nameRu: input.nameRu.trim(),
      nameVi: input.nameVi.trim(),
      nameEn: input.nameEn.trim(),
      color: input.color,
      icon: input.icon,
      isActive: true,
      isSystemDefault: false,
      sortOrder: maxOrder + 1,
      createdAt: now,
    };

    return this.persist({
      ...state,
      categories: [...state.categories, newCat],
    });
  }

  updateCategory(
    state: BudgetDatabaseState,
    categoryId: string,
    input: CategoryInput
  ): BudgetDatabaseState {
    this.assertHouseholdAccess(state, state.household.id);
    return this.persist({
      ...state,
      categories: state.categories.map((cat) =>
        cat.id === categoryId && cat.householdId === state.household.id
          ? {
              ...cat,
              nameRu: input.nameRu.trim(),
              nameVi: input.nameVi.trim(),
              nameEn: input.nameEn.trim(),
              color: input.color,
              icon: input.icon,
            }
          : cat
      ),
    });
  }

  toggleCategoryActive(state: BudgetDatabaseState, categoryId: string): BudgetDatabaseState {
    this.assertHouseholdAccess(state, state.household.id);
    return this.persist({
      ...state,
      categories: state.categories.map((cat) =>
        cat.id === categoryId && cat.householdId === state.household.id
          ? { ...cat, isActive: !cat.isActive }
          : cat
      ),
    });
  }

  addPaymentMethod(state: BudgetDatabaseState, input: PaymentMethodInput): BudgetDatabaseState {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);
    const now = new Date().toISOString();
    const maxOrder = state.paymentMethods.reduce((max, pm) => Math.max(max, pm.sortOrder), 0);

    const newPm: PaymentMethod = {
      id: generateId('pm'),
      householdId,
      name: input.name.trim(),
      type: input.type,
      isActive: true,
      sortOrder: maxOrder + 1,
      createdAt: now,
    };

    return this.persist({
      ...state,
      paymentMethods: [...state.paymentMethods, newPm],
    });
  }

  updatePaymentMethod(
    state: BudgetDatabaseState,
    paymentMethodId: string,
    input: PaymentMethodInput
  ): BudgetDatabaseState {
    this.assertHouseholdAccess(state, state.household.id);
    return this.persist({
      ...state,
      paymentMethods: state.paymentMethods.map((pm) =>
        pm.id === paymentMethodId && pm.householdId === state.household.id
          ? {
              ...pm,
              name: input.name.trim(),
              type: input.type,
              i18nKey: undefined, // Clear built-in translation key once user explicitly renames it
            }
          : pm
      ),
    });
  }

  togglePaymentMethodActive(
    state: BudgetDatabaseState,
    paymentMethodId: string
  ): BudgetDatabaseState {
    this.assertHouseholdAccess(state, state.household.id);
    return this.persist({
      ...state,
      paymentMethods: state.paymentMethods.map((pm) =>
        pm.id === paymentMethodId && pm.householdId === state.household.id
          ? { ...pm, isActive: !pm.isActive }
          : pm
      ),
    });
  }

  setLanguage(state: BudgetDatabaseState, language: Language): BudgetDatabaseState {
    return this.persist({
      ...state,
      settings: {
        ...state.settings,
        language,
        updatedAt: new Date().toISOString(),
      },
    });
  }

  setPrimaryCurrency(state: BudgetDatabaseState, primaryCurrency: Currency): BudgetDatabaseState {
    return this.persist({
      ...state,
      settings: {
        ...state.settings,
        primaryCurrency,
        updatedAt: new Date().toISOString(),
      },
    });
  }

  updateHouseholdName(state: BudgetDatabaseState, name: string): BudgetDatabaseState {
    return this.persist({
      ...state,
      household: {
        ...state.household,
        name: name.trim() || state.household.name,
      },
    });
  }

  addFamilyMember(state: BudgetDatabaseState, name: string): BudgetDatabaseState {
    const trimmed = name.trim();
    if (!trimmed) return state;
    const member: FamilyMember = {
      id: generateId('fm'),
      householdId: state.household.id,
      name: trimmed,
      role: 'member',
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    return this.persist({
      ...state,
      familyMembers: [...state.familyMembers, member],
    });
  }

  clearDemoTransactions(state: BudgetDatabaseState): BudgetDatabaseState {
    return this.persist({
      ...state,
      transactions: state.transactions.filter((tx) => !tx.isDemo),
    });
  }

  restoreDemoTransactions(state: BudgetDatabaseState): BudgetDatabaseState {
    const existingIds = new Set(state.transactions.map((t) => t.id));
    const samples = createSampleTransactions(state.household.id).filter(
      (s) => !existingIds.has(s.id)
    );
    // Ensure default categories & payment methods exist if user deleted/renamed? They can't delete defaults, only disable.
    const catIds = new Set(state.categories.map((c) => c.id));
    const missingCats = createDefaultCategories(state.household.id).filter(
      (c) => !catIds.has(c.id)
    );
    const pmIds = new Set(state.paymentMethods.map((p) => p.id));
    const missingPms = createDefaultPaymentMethods(state.household.id).filter(
      (p) => !pmIds.has(p.id)
    );

    return this.persist({
      ...state,
      categories: [...state.categories, ...missingCats],
      paymentMethods: [...state.paymentMethods, ...missingPms],
      transactions: [...samples, ...state.transactions],
    });
  }
}

export const budgetService = new BudgetService();

function generateCloudTextId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class CloudOperationError extends Error {
  readonly operation: string;
  readonly sourceFile: string;
  readonly code?: string;
  readonly isRlsError: boolean;
  readonly isPlanLimitError: boolean;
  readonly isTransferMigrationError: boolean;

  constructor(operation: string, cause: unknown, sourceFile = 'src/services/supabaseRepository.ts') {
    const pg = (cause ?? {}) as { code?: string; message?: string };
    const message = cause instanceof Error ? cause.message : pg.message || 'Unknown database error';
    const isPlanLimitError = /FREE_MONTHLY_LIMIT_REACHED/i.test(message);
    const isTransferMigrationError =
      /to_payment_method_id|transactions_type_check|null value in column "category_id"/i.test(
        message
      );
    const isRlsError =
      !isPlanLimitError &&
      !isTransferMigrationError &&
      (pg.code === '42501' ||
        /row-level security|permission denied|violates row-level security/i.test(message));

    super(message);
    this.name = 'CloudOperationError';
    this.operation = operation;
    this.sourceFile = sourceFile;
    this.code = pg.code;
    this.isRlsError = isRlsError;
    this.isPlanLimitError = isPlanLimitError;
    this.isTransferMigrationError = isTransferMigrationError;
  }
}

import { supabaseRepository } from './supabaseRepository';

export class CloudBudgetService {
  private assertHouseholdAccess(state: BudgetDatabaseState, householdId: string) {
    if (!state.household.id || state.household.id !== householdId) {
      throw new Error('Unauthorized household access');
    }
  }

  async addExpense(
    state: BudgetDatabaseState,
    input: CreateExpenseInput
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);

    const now = new Date().toISOString();
    const txType = input.type ?? 'expense';
    const tx: Transaction = {
      id: generateCloudTextId('tx'),
      householdId,
      type: txType,
      amount: input.amount,
      currency: state.settings.primaryCurrency,
      categoryId: txType === 'transfer' ? '' : input.categoryId,
      paymentMethodId: input.paymentMethodId,
      toPaymentMethodId: txType === 'transfer' ? input.toPaymentMethodId : undefined,
      familyMemberId: input.familyMemberId || state.settings.defaultFamilyMemberId,
      transactionDate: input.transactionDate,
      description: (input.description ?? '').trim(),
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const saved = await supabaseRepository.createTransaction(tx);
      return {
        ...state,
        transactions: [saved, ...state.transactions],
      };
    } catch (err) {
      throw new CloudOperationError('transactions.insert', err);
    }
  }

  async updateExpense(
    state: BudgetDatabaseState,
    input: UpdateExpenseInput
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);

    const target = state.transactions.find((t) => t.id === input.id);
    if (!target || target.householdId !== householdId) {
      throw new Error('Transaction not found in active household');
    }

    const nextType = input.type ?? target.type;
    const toPaymentMethodPatch =
      nextType === 'transfer'
        ? (input.toPaymentMethodId ?? target.toPaymentMethodId ?? null)
        : target.type === 'transfer'
          ? null
          : undefined;

    const updatedAt = new Date().toISOString();
    try {
      const saved = await supabaseRepository.updateTransaction(householdId, input.id, {
        type: nextType,
        amount: input.amount,
        transactionDate: input.transactionDate,
        categoryId: nextType === 'transfer' ? null : input.categoryId,
        paymentMethodId: input.paymentMethodId,
        toPaymentMethodId: toPaymentMethodPatch,
        familyMemberId: input.familyMemberId ?? target.familyMemberId ?? null,
        description: (input.description ?? '').trim(),
        updatedAt,
      });

      return {
        ...state,
        transactions: state.transactions.map((tx) => (tx.id === saved.id ? saved : tx)),
      };
    } catch (err) {
      throw new CloudOperationError('transactions.update', err);
    }
  }

  async deleteExpense(
    state: BudgetDatabaseState,
    transactionId: string
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);

    try {
      await supabaseRepository.deleteTransaction(householdId, transactionId);
      return {
        ...state,
        transactions: state.transactions.filter(
          (tx) => !(tx.id === transactionId && tx.householdId === householdId)
        ),
      };
    } catch (err) {
      throw new CloudOperationError('transactions.delete', err);
    }
  }

  async addCategory(
    state: BudgetDatabaseState,
    input: CategoryInput
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);

    const now = new Date().toISOString();
    const maxOrder = state.categories.reduce((max, c) => Math.max(max, c.sortOrder), 0);

    const newCat: Category = {
      id: generateCloudTextId('cat'),
      householdId,
      nameRu: input.nameRu.trim(),
      nameVi: input.nameVi.trim(),
      nameEn: input.nameEn.trim(),
      color: input.color,
      icon: input.icon,
      isActive: true,
      isSystemDefault: false,
      sortOrder: maxOrder + 1,
      createdAt: now,
    };

    try {
      const saved = await supabaseRepository.createCategory(newCat);
      return {
        ...state,
        categories: [...state.categories, saved],
      };
    } catch (err) {
      throw new CloudOperationError('categories.insert', err);
    }
  }

  async updateCategory(
    state: BudgetDatabaseState,
    categoryId: string,
    input: CategoryInput
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);

    try {
      const saved = await supabaseRepository.updateCategory(householdId, categoryId, {
        nameRu: input.nameRu.trim(),
        nameVi: input.nameVi.trim(),
        nameEn: input.nameEn.trim(),
        color: input.color,
        icon: input.icon,
      });

      return {
        ...state,
        categories: state.categories.map((cat) => (cat.id === saved.id ? saved : cat)),
      };
    } catch (err) {
      throw new CloudOperationError('categories.update', err);
    }
  }

  async toggleCategoryActive(
    state: BudgetDatabaseState,
    categoryId: string
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);
    const target = state.categories.find((c) => c.id === categoryId);
    if (!target) return state;

    try {
      const saved = await supabaseRepository.updateCategory(householdId, categoryId, {
        isActive: !target.isActive,
      });
      return {
        ...state,
        categories: state.categories.map((cat) => (cat.id === saved.id ? saved : cat)),
      };
    } catch (err) {
      throw new CloudOperationError('categories.toggleActive', err);
    }
  }

  async addPaymentMethod(
    state: BudgetDatabaseState,
    input: PaymentMethodInput
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);
    const now = new Date().toISOString();
    const maxOrder = state.paymentMethods.reduce((max, pm) => Math.max(max, pm.sortOrder), 0);

    const newPm: PaymentMethod = {
      id: generateCloudTextId('pm'),
      householdId,
      name: input.name.trim(),
      type: input.type,
      isActive: true,
      sortOrder: maxOrder + 1,
      createdAt: now,
    };

    try {
      const saved = await supabaseRepository.createPaymentMethod(newPm);
      return {
        ...state,
        paymentMethods: [...state.paymentMethods, saved],
      };
    } catch (err) {
      throw new CloudOperationError('payment_methods.insert', err);
    }
  }

  async updatePaymentMethod(
    state: BudgetDatabaseState,
    paymentMethodId: string,
    input: PaymentMethodInput
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);

    try {
      const saved = await supabaseRepository.updatePaymentMethod(householdId, paymentMethodId, {
        name: input.name.trim(),
        type: input.type,
      });

      return {
        ...state,
        paymentMethods: state.paymentMethods.map((pm) =>
          pm.id === saved.id ? { ...saved, i18nKey: undefined } : pm
        ),
      };
    } catch (err) {
      throw new CloudOperationError('payment_methods.update', err);
    }
  }

  async togglePaymentMethodActive(
    state: BudgetDatabaseState,
    paymentMethodId: string
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);
    const target = state.paymentMethods.find((p) => p.id === paymentMethodId);
    if (!target) return state;

    try {
      const saved = await supabaseRepository.updatePaymentMethod(householdId, paymentMethodId, {
        isActive: !target.isActive,
      });

      return {
        ...state,
        paymentMethods: state.paymentMethods.map((pm) => (pm.id === saved.id ? saved : pm)),
      };
    } catch (err) {
      throw new CloudOperationError('payment_methods.toggleActive', err);
    }
  }

  async setLanguage(
    state: BudgetDatabaseState,
    language: Language
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);

    try {
      const saved = await supabaseRepository.updateHouseholdSettings(householdId, { language });
      return {
        ...state,
        settings: saved,
      };
    } catch (err) {
      throw new CloudOperationError('household_settings.updateLanguage', err);
    }
  }

  async setPrimaryCurrency(
    state: BudgetDatabaseState,
    primaryCurrency: Currency
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);

    try {
      const saved = await supabaseRepository.updateHouseholdSettings(householdId, {
        primaryCurrency,
      });
      return {
        ...state,
        settings: saved,
      };
    } catch (err) {
      throw new CloudOperationError('household_settings.updateCurrency', err);
    }
  }

  async updateHouseholdName(
    state: BudgetDatabaseState,
    name: string
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);
    const cleanName = name.trim() || state.household.name;

    try {
      const saved = await supabaseRepository.updateHouseholdName(householdId, cleanName);
      return {
        ...state,
        household: saved,
      };
    } catch (err) {
      throw new CloudOperationError('households.updateName', err);
    }
  }

  async addFamilyMember(
    state: BudgetDatabaseState,
    name: string
  ): Promise<BudgetDatabaseState> {
    const householdId = state.household.id;
    this.assertHouseholdAccess(state, householdId);
    const trimmed = name.trim();
    if (!trimmed) return state;

    const member: FamilyMember = {
      id: generateCloudTextId('fm'),
      householdId,
      name: trimmed,
      role: 'member',
      isDefault: false,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    try {
      const saved = await supabaseRepository.createFamilyMember(member);
      return {
        ...state,
        familyMembers: [...state.familyMembers, saved],
      };
    } catch (err) {
      throw new CloudOperationError('family_members.insert', err);
    }
  }
}

export const cloudBudgetService = new CloudBudgetService();

