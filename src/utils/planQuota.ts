import type { Profile, SubscriptionPlan, SubscriptionStatusInfo } from '../types/budget';

export const FREE_MONTHLY_TRANSACTION_LIMIT = 30;
export const QUOTA_TIMEZONE = 'Asia/Ho_Chi_Minh';

export function getCanonicalMonthKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: QUOTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? String(now.getUTCFullYear());
  const month =
    parts.find((p) => p.type === 'month')?.value ??
    String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function isPaidSubscriptionActive(
  plan: SubscriptionPlan | undefined,
  expiresAt: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (plan !== 'paid') return false;
  if (!expiresAt) return true;
  const expiryMs = Date.parse(expiresAt);
  if (Number.isNaN(expiryMs)) return false;
  return expiryMs > now.getTime();
}

export function resolveEffectivePlan(
  plan: SubscriptionPlan | undefined,
  expiresAt: string | null | undefined,
  now: Date = new Date()
): SubscriptionPlan {
  return isPaidSubscriptionActive(plan, expiresAt, now) ? 'paid' : 'free';
}

export function buildFallbackSubscriptionStatus(
  profile: Pick<Profile, 'role' | 'plan' | 'subscriptionExpiresAt'>,
  usedThisMonth = 0,
  now: Date = new Date()
): SubscriptionStatusInfo {
  const storedPlan: SubscriptionPlan = profile.plan ?? 'free';
  const isPaidActive = isPaidSubscriptionActive(storedPlan, profile.subscriptionExpiresAt, now);
  const effectivePlan: SubscriptionPlan = isPaidActive ? 'paid' : 'free';
  const safeUsed = Math.max(0, usedThisMonth);

  return {
    role: profile.role ?? 'user',
    storedPlan,
    effectivePlan,
    isPaidActive,
    subscriptionExpiresAt: profile.subscriptionExpiresAt ?? null,
    currentMonthKey: getCanonicalMonthKey(now),
    usedThisMonth: safeUsed,
    monthlyLimit: isPaidActive ? null : FREE_MONTHLY_TRANSACTION_LIMIT,
    remainingThisMonth: isPaidActive
      ? null
      : Math.max(FREE_MONTHLY_TRANSACTION_LIMIT - safeUsed, 0),
    canCreateTransaction: isPaidActive || safeUsed < FREE_MONTHLY_TRANSACTION_LIMIT,
    serverNow: now.toISOString(),
  };
}

/**
 * Compute new subscription expiration ISO string by adding `days` either from `now`
 * or (when extending an active future expiry) from the existing expiration date.
 */
export function computeSubscriptionExpiryISO(
  days: number,
  existingExpiresAt?: string | null,
  extendFromExisting = false,
  now: Date = new Date()
): string {
  let baseMs = now.getTime();
  if (extendFromExisting && existingExpiresAt) {
    const existingMs = Date.parse(existingExpiresAt);
    if (!Number.isNaN(existingMs) && existingMs > baseMs) {
      baseMs = existingMs;
    }
  }
  const target = new Date(baseMs + days * 24 * 60 * 60 * 1000);
  return target.toISOString();
}

/**
 * Convert an HTML date input ('YYYY-MM-DD') into end-of-day ISO timestamp in Asia/Ho_Chi_Minh (+07:00).
 */
export function dateInputToEndOfDayISO(dateStr: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const iso = `${dateStr}T23:59:59+07:00`;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString();
}

export function isoToDateInputInQuotaTz(iso: string | null | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: QUOTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dt);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  if (!y || !m || !d) return '';
  return `${y}-${m}-${d}`;
}
