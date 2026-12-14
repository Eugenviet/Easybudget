import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import {
  createDefaultCategories,
  createDefaultFamilyMembers,
  createDefaultIncomeCategories,
  createDefaultPaymentMethods,
} from '../database/seed';
import { requireSupabaseClient } from '../lib/supabase';
import type {
  Household,
  HouseholdSettings,
  Language,
  Profile,
  SubscriptionStatusInfo,
} from '../types/budget';
import { getCanonicalMonthKey, buildFallbackSubscriptionStatus } from '../utils/planQuota';
import { mapHouseholdFromRow, type HouseholdRow } from './supabaseMappers';
import { supabaseRepository, type HouseholdBundle } from './supabaseRepository';

export type BootstrapStep =
  | 'profile'
  | 'membership_lookup'
  | 'household_lookup'
  | 'household_create'
  | 'household_user_create'
  | 'family_member_create'
  | 'settings_create'
  | 'categories_create'
  | 'payment_methods_create'
  | 'bundle_load';

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

export class HouseholdBootstrapError extends Error {
  readonly step: BootstrapStep;
  readonly householdId?: string;
  readonly isRlsError: boolean;
  readonly supabaseCode?: string;
  readonly supabaseDetails?: string;
  readonly supabaseHint?: string;

  constructor(
    step: BootstrapStep,
    cause: unknown,
    householdId?: string
  ) {
    const pg = (cause ?? {}) as PostgrestLikeError;
    const rawMsg =
      cause instanceof Error
        ? cause.message
        : pg.message || 'Unknown bootstrap error';

    const isRlsError =
      pg.code === '42501' ||
      /row-level security|permission denied|violates row-level security/i.test(rawMsg);

    super(`[${step}] ${rawMsg}`);
    this.name = 'HouseholdBootstrapError';
    this.step = step;
    this.householdId = householdId;
    this.isRlsError = isRlsError;
    this.supabaseCode = pg.code;
    this.supabaseDetails = pg.details;
    this.supabaseHint = pg.hint;
  }
}

export interface BootstrapResult extends HouseholdBundle {
  profile: Profile;
  subscriptionStatus: SubscriptionStatusInfo;
  createdNewHousehold: boolean;
}

const DEFAULT_HOUSEHOLD_NAMES: Record<Language, string> = {
  ru: 'Основной кабинет',
  vi: 'Sổ chi tiêu chính',
  en: 'Main Workspace',
};

const DEFAULT_OWNER_MEMBER_NAMES: Record<Language, string> = {
  ru: 'Семья',
  vi: 'Gia đình',
  en: 'Family',
};

// In-memory single-flight lock per user ID so concurrent auth events never double-bootstrap
const inflightByUser = new Map<string, Promise<BootstrapResult>>();

function generateTextId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function runStep<T>(
  step: BootstrapStep,
  fn: () => Promise<T>,
  householdId?: string
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HouseholdBootstrapError) {
      throw err;
    }
    throw new HouseholdBootstrapError(step, err, householdId);
  }
}

/**
 * Checks if the user already owns an orphan household created before household_users
 * succeeded in an interrupted previous run. Fails soft if RLS restricts pre-membership SELECT.
 */
async function findExistingOwnedHousehold(userId: string): Promise<Household | null> {
  const client = requireSupabaseClient();
  const { data, error } = await client
    .from('households')
    .select('*')
    .eq('owner_user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle<HouseholdRow>();

  if (error) {
    const pg = error as PostgrestLikeError;
    const isRls =
      pg.code === '42501' ||
      /row-level security|permission denied/i.test(pg.message ?? '');
    if (isRls) {
      return null;
    }
    throw error;
  }

  return data ? mapHouseholdFromRow(data) : null;
}

async function executeBootstrap(
  authUser: SupabaseAuthUser,
  preferredLanguage: Language
): Promise<BootstrapResult> {
  const now = new Date().toISOString();
  const email = authUser.email ?? '';
  const metaName =
    typeof authUser.user_metadata?.display_name === 'string'
      ? authUser.user_metadata.display_name.trim()
      : '';
  const displayName = metaName || email.split('@')[0] || 'User';

  // 1. Ensure user profile exists (profiles.id is UUID = auth.uid())
  const profile = await runStep('profile', () =>
    supabaseRepository.upsertProfile({
      id: authUser.id,
      email,
      displayName,
      createdAt: now,
    })
  );

  // 2. Check existing membership in household_users
  const memberships = await runStep('membership_lookup', () =>
    supabaseRepository.listUserMemberships(authUser.id)
  );

  let householdId: string;
  let createdNewHousehold = false;

  if (memberships.length > 0) {
    householdId = memberships[0].householdId;
  } else {
    // Check if an earlier interrupted run created the household before household_users
    const orphanOwned = await runStep('household_lookup', () =>
      findExistingOwnedHousehold(authUser.id)
    );

    if (orphanOwned) {
      householdId = orphanOwned.id;
    } else {
      householdId = generateTextId('hh');
      createdNewHousehold = true;
      await runStep(
        'household_create',
        () =>
          supabaseRepository.insertHousehold({
            id: householdId,
            name: DEFAULT_HOUSEHOLD_NAMES[preferredLanguage],
            ownerUserId: authUser.id,
            createdAt: now,
          }),
        householdId
      );
    }

    await runStep(
      'household_user_create',
      () =>
        supabaseRepository.insertHouseholdUser({
          householdId,
          userId: authUser.id,
          role: 'owner',
          createdAt: now,
        }),
      householdId
    );
  }

  // 3. Idempotently ensure default child records exist for this household_id (TEXT)
  const [existingMembers, existingSettings, existingCategories, existingPaymentMethods] =
    await Promise.all([
      runStep('family_member_create', () => supabaseRepository.listFamilyMembers(householdId), householdId),
      runStep('settings_create', () => supabaseRepository.getHouseholdSettings(householdId), householdId),
      runStep('categories_create', () => supabaseRepository.listCategories(householdId), householdId),
      runStep('payment_methods_create', () => supabaseRepository.listPaymentMethods(householdId), householdId),
    ]);

  let defaultFamilyMemberId = existingMembers[0]?.id;

  if (existingMembers.length === 0) {
    const defaultMembers = createDefaultFamilyMembers(
      householdId,
      true,
      displayName || DEFAULT_OWNER_MEMBER_NAMES[preferredLanguage]
    );
    await runStep(
      'family_member_create',
      () => supabaseRepository.createFamilyMembersBatch(defaultMembers),
      householdId
    );
    defaultFamilyMemberId = defaultMembers[0]?.id;
  }

  if (!existingSettings) {
    const initialSettings: HouseholdSettings = {
      householdId,
      language: preferredLanguage,
      primaryCurrency: 'VND',
      defaultFamilyMemberId,
      updatedAt: now,
    };
    await runStep(
      'settings_create',
      () => supabaseRepository.upsertHouseholdSettings(initialSettings),
      householdId
    );
  }

  if (existingCategories.length === 0) {
    const defaultCategories = createDefaultCategories(householdId, true);
    await runStep(
      'categories_create',
      () => supabaseRepository.createCategoriesBatch(defaultCategories),
      householdId
    );
  } else {
    const existingIds = new Set(existingCategories.map((c) => c.id));
    const existingNames = new Set(
      existingCategories.flatMap((c) =>
        [c.nameRu, c.nameVi, c.nameEn].map((n) => n.trim().toLowerCase()).filter(Boolean)
      )
    );
    const missingIncomeCategories = createDefaultIncomeCategories(householdId, true).filter(
      (cat) =>
        !existingIds.has(cat.id) &&
        !existingNames.has(cat.nameRu.trim().toLowerCase()) &&
        !existingNames.has(cat.nameEn.trim().toLowerCase())
    );
    if (missingIncomeCategories.length > 0) {
      await runStep(
        'categories_create',
        () => supabaseRepository.createCategoriesBatch(missingIncomeCategories),
        householdId
      );
    }
  }

  if (existingPaymentMethods.length === 0) {
    const defaultMethods = createDefaultPaymentMethods(householdId, true);
    await runStep(
      'payment_methods_create',
      () => supabaseRepository.createPaymentMethodsBatch(defaultMethods),
      householdId
    );
  }

  // 4. Load complete household bundle and live subscription/quota status
  const [bundle, rawSubscriptionStatus] = await Promise.all([
    runStep('bundle_load', () => supabaseRepository.loadHouseholdBundle(householdId), householdId),
    supabaseRepository.getMySubscriptionStatus(profile).catch(() => null),
  ]);

  const monthKey = getCanonicalMonthKey();
  const fallbackMonthCount = bundle.transactions.filter(
    (tx) => tx.createdAt.slice(0, 7) === monthKey
  ).length;
  const subscriptionStatus =
    rawSubscriptionStatus ?? buildFallbackSubscriptionStatus(profile, fallbackMonthCount);

  return {
    ...bundle,
    profile,
    subscriptionStatus,
    createdNewHousehold,
  };
}

/**
 * Idempotent household initialization upon authenticated session.
 * Safe against concurrent calls and interrupted earlier runs.
 */
export async function ensureUserHouseholdInitialized(
  authUser: SupabaseAuthUser,
  preferredLanguage: Language = 'ru'
): Promise<BootstrapResult> {
  const existingPromise = inflightByUser.get(authUser.id);
  if (existingPromise) {
    return existingPromise;
  }

  const runPromise = executeBootstrap(authUser, preferredLanguage).finally(() => {
    inflightByUser.delete(authUser.id);
  });

  inflightByUser.set(authUser.id, runPromise);
  return runPromise;
}
