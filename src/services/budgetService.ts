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
} from '../types/budget';
import { activeStorageAdapter, type BudgetStorageAdapter } from './storageAdapter';

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export interface CreateExpenseInput {
  amount: number;
  transactionDate: string;
  categoryId: string;
  paymentMethodId: string;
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
    const tx: Transaction = {
      id: generateId('tx'),
      householdId,
      type: 'expense',
      amount: input.amount,
      currency: state.settings.primaryCurrency,
      categoryId: input.categoryId,
      paymentMethodId: input.paymentMethodId,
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
      return {
        ...tx,
        amount: input.amount,
        transactionDate: input.transactionDate,
        categoryId: input.categoryId,
        paymentMethodId: input.paymentMethodId,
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
