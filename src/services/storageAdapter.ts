import { createInitialDatabaseState } from '../database/seed';
import type { BudgetDatabaseState } from '../types/budget';

const STORAGE_KEY = 'easybudget_local_db_v1';

/**
 * Abstract storage contract so UI & business services remain independent
 * of the persistence engine (localStorage prototype vs Cloudflare Workers + D1 API).
 */
export interface BudgetStorageAdapter {
  readonly mode: 'local-storage' | 'cloudflare-d1-api';
  loadState(): BudgetDatabaseState;
  saveState(state: BudgetDatabaseState): void;
  clearState(): void;
}

export class LocalStorageBudgetAdapter implements BudgetStorageAdapter {
  readonly mode = 'local-storage' as const;

  loadState(): BudgetDatabaseState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = createInitialDatabaseState(true);
        this.saveState(initial);
        return initial;
      }
      const parsed = JSON.parse(raw) as Partial<BudgetDatabaseState>;
      const fallback = createInitialDatabaseState(false);

      return {
        schemaVersion: parsed.schemaVersion ?? fallback.schemaVersion,
        user: parsed.user ?? fallback.user,
        household: parsed.household ?? fallback.household,
        settings: {
          ...fallback.settings,
          ...(parsed.settings ?? {}),
        },
        familyMembers: Array.isArray(parsed.familyMembers) && parsed.familyMembers.length > 0
          ? parsed.familyMembers
          : fallback.familyMembers,
        categories: Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : fallback.categories,
        paymentMethods: Array.isArray(parsed.paymentMethods) && parsed.paymentMethods.length > 0
          ? parsed.paymentMethods
          : fallback.paymentMethods,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      };
    } catch {
      const initial = createInitialDatabaseState(true);
      this.saveState(initial);
      return initial;
    }
  }

  saveState(state: BudgetDatabaseState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota or restricted mode; keep running safely in memory
    }
  }

  clearState(): void {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}

/**
 * Future Cloudflare Workers + D1 adapter contract reference.
 * Not active in local prototype mode; prepared for seamless migration.
 */
export interface CloudflareApiEndpoints {
  getBootstrap: string; // GET /api/households/:householdId/bootstrap
  transactions: string; // GET, POST /api/households/:householdId/transactions
  transactionById: string; // PATCH, DELETE /api/households/:householdId/transactions/:id
  categories: string; // GET, POST, PATCH /api/households/:householdId/categories
  paymentMethods: string; // GET, POST, PATCH /api/households/:householdId/payment-methods
  settings: string; // PATCH /api/households/:householdId/settings
}

export const CLOUDFLARE_WORKER_ROUTES: CloudflareApiEndpoints = {
  getBootstrap: '/api/households/:householdId/bootstrap',
  transactions: '/api/households/:householdId/transactions',
  transactionById: '/api/households/:householdId/transactions/:id',
  categories: '/api/households/:householdId/categories',
  paymentMethods: '/api/households/:householdId/payment-methods',
  settings: '/api/households/:householdId/settings',
};

export const activeStorageAdapter: BudgetStorageAdapter = new LocalStorageBudgetAdapter();
