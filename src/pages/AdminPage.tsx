import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Crown,
  Database,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { TranslationDictionary } from '../i18n/types';
import { adminService, AdminServiceError } from '../services/adminService';
import type {
  AdminUsersPayload,
  AdminUserSummary,
  Language,
  SubscriptionPlan,
} from '../types/budget';
import {
  computeSubscriptionExpiryISO,
  dateInputToEndOfDayISO,
  isoToDateInputInQuotaTz,
} from '../utils/planQuota';

interface AdminPageProps {
  currentUserId: string;
  language: Language;
  dict: TranslationDictionary;
  onNotify: (message: string, kind?: 'success' | 'error' | 'info') => void;
  onOwnSubscriptionChanged: () => Promise<void> | void;
}

type PlanFilter = 'all' | SubscriptionPlan;
const PAGE_SIZE = 20;

function formatDateTime(iso: string | null | undefined, language: Language): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  const locale = language === 'ru' ? 'ru-RU' : language === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dt);
}

export function AdminPage({
  currentUserId,
  language,
  dict,
  onNotify,
  onOwnSubscriptionChanged,
}: AdminPageProps) {
  const [payload, setPayload] = useState<AdminUsersPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<PlanFilter>('all');
  const [page, setPage] = useState(1);

  const [selectedUser, setSelectedUser] = useState<AdminUserSummary | null>(null);
  const [customDate, setCustomDate] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const result = await adminService.listUsers('');
      setPayload(result);
      setSelectedUser((prev) =>
        prev ? result.users.find((u) => u.id === prev.id) ?? null : null
      );
    } catch (err) {
      if (err instanceof AdminServiceError && err.isForbidden) {
        setErrorMsg(dict.admin.forbiddenMessage);
      } else {
        const rawMsg = err instanceof Error ? err.message : String(err ?? '');
        if (/could not find the function|function .* does not exist|PGRST202|42883/i.test(rawMsg)) {
          setErrorMsg(dict.admin.migrationMissingMessage);
        } else {
          setErrorMsg(rawMsg || dict.common.operationFailed);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [dict.admin.forbiddenMessage, dict.admin.migrationMissingMessage, dict.common.operationFailed]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (!selectedUser) {
      setCustomDate('');
      return;
    }
    const existingInput = isoToDateInputInQuotaTz(selectedUser.subscriptionExpiresAt);
    if (existingInput) {
      setCustomDate(existingInput);
    } else {
      setCustomDate(
        isoToDateInputInQuotaTz(computeSubscriptionExpiryISO(30, null, false))
      );
    }
  }, [selectedUser]);

  const filteredUsers = useMemo(() => {
    const users = payload?.users ?? [];
    const q = search.trim().toLowerCase();
    return users.filter((user) => {
      if (planFilter !== 'all' && user.effectivePlan !== planFilter) {
        return false;
      }
      if (q) {
        const emailMatch = user.email.toLowerCase().includes(q);
        const nameMatch = user.displayName.toLowerCase().includes(q);
        if (!emailMatch && !nameMatch) return false;
      }
      return true;
    });
  }, [payload?.users, planFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredUsers.slice(start, start + PAGE_SIZE);
  }, [filteredUsers, safePage]);

  useEffect(() => {
    setPage(1);
  }, [search, planFilter]);

  const applyPlanUpdate = async (
    targetUser: AdminUserSummary,
    nextPlan: SubscriptionPlan,
    nextExpiresAt: string | null,
    successToast: string
  ) => {
    if (isUpdating) return;
    setIsUpdating(true);
    try {
      await adminService.updateSubscription({
        targetUserId: targetUser.id,
        nextPlan,
        nextExpiresAt,
      });
      await loadUsers();
      if (targetUser.id === currentUserId) {
        await onOwnSubscriptionChanged();
      }
      onNotify(successToast, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : dict.admin.toasts.updateFailed;
      onNotify(msg, 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAssignFree = (targetUser: AdminUserSummary) => {
    void applyPlanUpdate(targetUser, 'free', null, dict.admin.toasts.updatedToFree);
  };

  const handleAssignPaidDays = (targetUser: AdminUserSummary, days: number) => {
    const expiresAt = computeSubscriptionExpiryISO(days, null, false);
    void applyPlanUpdate(targetUser, 'paid', expiresAt, dict.admin.toasts.updatedToPaid);
  };

  const handleExtendPaidDays = (targetUser: AdminUserSummary, days: number) => {
    const expiresAt = computeSubscriptionExpiryISO(
      days,
      targetUser.subscriptionExpiresAt,
      true
    );
    void applyPlanUpdate(targetUser, 'paid', expiresAt, dict.admin.toasts.extendedPaid);
  };

  const handleCustomDateSubmit = (e: FormEvent, targetUser: AdminUserSummary) => {
    e.preventDefault();
    const iso = dateInputToEndOfDayISO(customDate);
    if (!iso) {
      onNotify(dict.admin.modal.invalidDateError, 'error');
      return;
    }
    void applyPlanUpdate(targetUser, 'paid', iso, dict.admin.toasts.updatedToPaid);
  };

  const stats = payload?.stats;

  const renderStatusBadge = (user: AdminUserSummary) => {
    if (user.subscriptionStatus === 'active') {
      return (
        <span className="inline-flex items-center rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          {dict.admin.statuses.active}
        </span>
      );
    }
    if (user.subscriptionStatus === 'expired') {
      return (
        <span className="inline-flex items-center rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
          {dict.admin.statuses.expired}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
        {dict.admin.statuses.free}
      </span>
    );
  };

  const renderPlanBadge = (plan: SubscriptionPlan) => {
    if (plan === 'paid') {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white">
          <Crown size={12} />
          <span>{dict.plan.paidName}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
        {dict.plan.freeName}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck size={22} className="text-emerald-600" />
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {dict.admin.title}
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">{dict.admin.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void loadUsers()}
          disabled={isLoading}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
          <span>{dict.admin.refreshButton}</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {/* Top Real-Time Statistics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{dict.admin.stats.totalUsers}</span>
            <Users size={15} className="text-slate-400" />
          </div>
          <div className="font-mono-tabular mt-2 text-2xl font-bold text-slate-900">
            {stats ? stats.totalUsers : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{dict.admin.stats.freeUsers}</span>
            <UserCheck size={15} className="text-slate-400" />
          </div>
          <div className="font-mono-tabular mt-2 text-2xl font-bold text-slate-900">
            {stats ? stats.freeUsers : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-700">
            <span>{dict.admin.stats.paidUsers}</span>
            <Crown size={15} className="text-emerald-600" />
          </div>
          <div className="font-mono-tabular mt-2 text-2xl font-bold text-emerald-700">
            {stats ? stats.paidUsers : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{dict.admin.stats.totalTransactions}</span>
            <Database size={15} className="text-slate-400" />
          </div>
          <div className="font-mono-tabular mt-2 text-2xl font-bold text-slate-900">
            {stats ? stats.totalTransactions : '—'}
          </div>
        </div>

        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:col-span-1">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{dict.admin.stats.currentMonthTransactions}</span>
            <Activity size={15} className="text-slate-400" />
          </div>
          <div className="font-mono-tabular mt-2 text-2xl font-bold text-slate-900">
            {stats ? stats.currentMonthTransactions : '—'}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={dict.admin.filters.searchPlaceholder}
            className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/50 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:w-auto">
          {(['all', 'free', 'paid'] as PlanFilter[]).map((filterKey) => {
            const label =
              filterKey === 'all'
                ? dict.admin.filters.all
                : filterKey === 'free'
                  ? dict.admin.filters.free
                  : dict.admin.filters.paid;
            const active = planFilter === filterKey;
            return (
              <button
                key={filterKey}
                type="button"
                onClick={() => setPlanFilter(filterKey)}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Users Table (Desktop) & Cards (Mobile) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {isLoading && !payload ? (
          <div className="p-8 text-center text-sm text-slate-500">{dict.admin.loading}</div>
        ) : pagedUsers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {dict.admin.filters.noUsersFound}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                    <th className="px-5 py-3.5">{dict.admin.table.user}</th>
                    <th className="px-4 py-3.5">{dict.admin.table.registeredAt}</th>
                    <th className="px-4 py-3.5">{dict.admin.table.plan}</th>
                    <th className="px-4 py-3.5">{dict.admin.table.monthOps}</th>
                    <th className="px-4 py-3.5">{dict.admin.table.totalOps}</th>
                    <th className="px-4 py-3.5">{dict.admin.table.expiresAt}</th>
                    <th className="px-4 py-3.5">{dict.admin.table.status}</th>
                    <th className="px-5 py-3.5 text-right">{dict.admin.table.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedUsers.map((user) => (
                    <tr
                      key={user.id}
                      onClick={() => setSelectedUser(user)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{user.email}</span>
                          {user.role === 'owner' && (
                            <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              {dict.admin.table.ownerTag}
                            </span>
                          )}
                        </div>
                        {user.displayName && (
                          <div className="mt-0.5 text-xs text-slate-500">{user.displayName}</div>
                        )}
                      </td>
                      <td className="font-mono-tabular px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(user.createdAt, language)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {renderPlanBadge(user.effectivePlan)}
                      </td>
                      <td className="font-mono-tabular px-4 py-3.5 font-semibold text-slate-800">
                        {user.currentMonthTransactions}
                      </td>
                      <td className="font-mono-tabular px-4 py-3.5 text-slate-600">
                        {user.totalTransactions}
                      </td>
                      <td className="font-mono-tabular px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {user.subscriptionExpiresAt
                          ? formatDateTime(user.subscriptionExpiresAt, language)
                          : dict.admin.table.noExpiry}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {renderStatusBadge(user)}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUser(user);
                          }}
                          className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {dict.admin.table.manageButton}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Cards */}
            <div className="divide-y divide-slate-100 lg:hidden">
              {pagedUsers.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => setSelectedUser(user)}
                  className="flex w-full flex-col gap-2.5 px-4 py-4 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {user.email}
                        </span>
                        {user.role === 'owner' && (
                          <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {dict.admin.table.ownerTag}
                          </span>
                        )}
                      </div>
                      {user.displayName && (
                        <div className="mt-0.5 text-xs text-slate-500">{user.displayName}</div>
                      )}
                    </div>
                    {renderPlanBadge(user.effectivePlan)}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span>
                      {dict.admin.table.monthOps}:{' '}
                      <strong className="font-mono-tabular text-slate-900">
                        {user.currentMonthTransactions}
                      </strong>
                    </span>
                    <span>
                      {dict.admin.table.totalOps}:{' '}
                      <strong className="font-mono-tabular text-slate-900">
                        {user.totalTransactions}
                      </strong>
                    </span>
                    <span>
                      {dict.admin.table.registeredAt}:{' '}
                      <span className="font-mono-tabular">
                        {formatDateTime(user.createdAt, language)}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {renderStatusBadge(user)}
                    <span className="font-mono-tabular text-xs text-slate-500">
                      {user.subscriptionExpiresAt
                        ? `${dict.admin.table.expiresAt}: ${formatDateTime(user.subscriptionExpiresAt, language)}`
                        : ''}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Pagination Footer */}
            {filteredUsers.length > PAGE_SIZE && (
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-600 sm:px-5">
                <span>
                  {dict.admin.pagination.showing} {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filteredUsers.length)}{' '}
                  {dict.admin.pagination.of} {filteredUsers.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft size={14} />
                    <span>{dict.admin.pagination.prev}</span>
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <span>{dict.admin.pagination.next}</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* User Detail Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-user-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-xl sm:rounded-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <h3
                id="admin-user-modal-title"
                className="text-lg font-semibold text-slate-900"
              >
                {dict.admin.modal.title}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                aria-label={dict.common.close}
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Summary Grid */}
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
                <div className="col-span-2">
                  <div className="text-slate-500">{dict.admin.modal.emailLabel}</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    {selectedUser.email}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{dict.admin.modal.nameLabel}</div>
                  <div className="mt-0.5 font-medium text-slate-900">
                    {selectedUser.displayName || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{dict.admin.modal.currentPlanLabel}</div>
                  <div className="mt-1 flex items-center gap-2">
                    {renderPlanBadge(selectedUser.effectivePlan)}
                    {renderStatusBadge(selectedUser)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{dict.admin.modal.monthOpsLabel}</div>
                  <div className="font-mono-tabular mt-0.5 text-base font-bold text-slate-900">
                    {selectedUser.currentMonthTransactions}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{dict.admin.modal.totalOpsLabel}</div>
                  <div className="font-mono-tabular mt-0.5 text-base font-bold text-slate-900">
                    {selectedUser.totalTransactions}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{dict.admin.modal.registeredAtLabel}</div>
                  <div className="font-mono-tabular mt-0.5 font-medium text-slate-800">
                    {formatDateTime(selectedUser.createdAt, language)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">{dict.admin.modal.expiresAtLabel}</div>
                  <div className="font-mono-tabular mt-0.5 font-medium text-slate-800">
                    {selectedUser.subscriptionExpiresAt
                      ? formatDateTime(selectedUser.subscriptionExpiresAt, language)
                      : dict.admin.table.noExpiry}
                  </div>
                </div>
              </div>

              {/* Action 1: Assign PAID (preset durations) */}
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  {dict.admin.modal.assignPaidTitle}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleAssignPaidDays(selectedUser, 30)}
                    className="min-h-[42px] rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {dict.admin.modal.assignPaid30}
                  </button>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleAssignPaidDays(selectedUser, 90)}
                    className="min-h-[42px] rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {dict.admin.modal.assignPaid90}
                  </button>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleAssignPaidDays(selectedUser, 365)}
                    className="min-h-[42px] rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {dict.admin.modal.assignPaid365}
                  </button>
                </div>
              </div>

              {/* Action 2: Extend existing subscription */}
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  {dict.admin.modal.extendTitle}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleExtendPaidDays(selectedUser, 30)}
                    className="min-h-[40px] rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50"
                  >
                    {dict.admin.modal.extend30}
                  </button>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleExtendPaidDays(selectedUser, 90)}
                    className="min-h-[40px] rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50"
                  >
                    {dict.admin.modal.extend90}
                  </button>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleExtendPaidDays(selectedUser, 365)}
                    className="min-h-[40px] rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-50"
                  >
                    {dict.admin.modal.extend365}
                  </button>
                </div>
              </div>

              {/* Action 3: Set exact expiration date */}
              <form
                onSubmit={(e) => handleCustomDateSubmit(e, selectedUser)}
                className="rounded-2xl border border-slate-200 p-3.5"
              >
                <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <CalendarClock size={14} className="text-slate-500" />
                  <span>{dict.admin.modal.customExpiryTitle}</span>
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="min-h-[42px] flex-1 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="min-h-[42px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    {dict.admin.modal.customExpiryButton}
                  </button>
                </div>
              </form>

              {/* Action 4: Assign FREE */}
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={isUpdating || selectedUser.effectivePlan === 'free'}
                  onClick={() => handleAssignFree(selectedUser)}
                  className="min-h-[42px] rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {dict.admin.modal.assignFreeButton}
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {dict.common.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
