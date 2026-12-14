import { useEffect, useState, type FormEvent } from 'react';
import {
  ChevronRight,
  CreditCard,
  Crown,
  Database,
  Download,
  FolderKanban,
  LogOut,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import type { TranslationDictionary } from '../i18n/types';
import type {
  AppSection,
  Currency,
  FamilyMember,
  Language,
  SubscriptionStatusInfo,
} from '../types/budget';

interface SettingsPageProps {
  language: Language;
  primaryCurrency: Currency;
  householdName: string;
  familyMembers: FamilyMember[];
  hasDemoTransactions: boolean;
  totalTransactionsCount: number;
  userEmail?: string;
  isCloudMode?: boolean;
  isOwner?: boolean;
  subscriptionStatus?: SubscriptionStatusInfo | null;
  dict: TranslationDictionary;
  onLanguageChange: (lang: Language) => Promise<boolean> | boolean | void;
  onCurrencyChange: (currency: Currency) => Promise<boolean> | boolean | void;
  onHouseholdNameSave: (name: string) => Promise<boolean> | boolean | void;
  onAddFamilyMember: (name: string) => Promise<boolean> | boolean | void;
  onNavigate: (section: AppSection) => void;
  onExportAllCsv: () => void;
  onClearDemo: () => void;
  onRestoreDemo: () => void;
  onSignOut?: () => void;
}

const CURRENCIES: Currency[] = ['VND', 'RUB', 'USD', 'EUR'];

export function SettingsPage({
  language,
  primaryCurrency,
  householdName,
  familyMembers,
  hasDemoTransactions,
  totalTransactionsCount,
  userEmail,
  isCloudMode = false,
  isOwner = false,
  subscriptionStatus,
  dict,
  onLanguageChange,
  onCurrencyChange,
  onHouseholdNameSave,
  onAddFamilyMember,
  onNavigate,
  onExportAllCsv,
  onClearDemo,
  onRestoreDemo,
  onSignOut,
}: SettingsPageProps) {
  const [cabinetName, setCabinetName] = useState(householdName);
  const [memberName, setMemberName] = useState('');
  const [isSavingCabinet, setIsSavingCabinet] = useState(false);
  const [isAddingMember, setIsAddingMember] = useState(false);

  useEffect(() => {
    setCabinetName(householdName);
  }, [householdName]);

  const handleSaveCabinet = async (e: FormEvent) => {
    e.preventDefault();
    if (isSavingCabinet) return;
    setIsSavingCabinet(true);
    try {
      await onHouseholdNameSave(cabinetName);
    } finally {
      setIsSavingCabinet(false);
    }
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (isAddingMember || !memberName.trim()) return;
    setIsAddingMember(true);
    try {
      const ok = await onAddFamilyMember(memberName);
      if (ok !== false) {
        setMemberName('');
      }
    } finally {
      setIsAddingMember(false);
    }
  };

  const formatExpiry = (iso: string | null | undefined) => {
    if (!iso) return '—';
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '—';
    const locale = language === 'ru' ? 'ru-RU' : language === 'vi' ? 'vi-VN' : 'en-US';
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(dt);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          {dict.settingsPage.title}
        </h2>
        <p className="mt-1 text-sm text-slate-500">{dict.settingsPage.subtitle}</p>
      </div>

      {/* Subscription Plan & Admin Entry */}
      {isCloudMode && subscriptionStatus && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-base font-semibold text-slate-900">
                  {dict.plan.sectionTitle}
                </h3>
                {subscriptionStatus.isPaidActive ? (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                    <Crown size={12} />
                    <span>{dict.plan.paidName}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {dict.plan.freeName}
                  </span>
                )}
              </div>

              {subscriptionStatus.isPaidActive ? (
                <p className="mt-1.5 text-sm text-slate-600">
                  {dict.plan.unlimitedLabel}
                  {subscriptionStatus.subscriptionExpiresAt && (
                    <>
                      {' · '}
                      <span className="font-medium text-slate-800">
                        {dict.plan.expiresAtLabel}:{' '}
                        {formatExpiry(subscriptionStatus.subscriptionExpiresAt)}
                      </span>
                    </>
                  )}
                </p>
              ) : (
                <div className="mt-1.5 space-y-1 text-sm text-slate-600">
                  <p>
                    {dict.plan.monthlyUsageLabel}:{' '}
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {subscriptionStatus.usedThisMonth} / {subscriptionStatus.monthlyLimit ?? 30}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {dict.plan.limitReachedResetNote} {dict.plan.limitReachedContactAdmin}
                  </p>
                </div>
              )}
            </div>

            {isOwner && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <ShieldCheck size={16} />
                <span>{dict.plan.openAdminButton}</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Language & Currency */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h3 className="text-base font-semibold text-slate-900">
            {dict.settingsPage.languageSectionTitle}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {dict.settingsPage.languageSectionDesc}
          </p>
          <div className="mt-4">
            <LanguageSwitcher language={language} onChange={onLanguageChange} />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h3 className="text-base font-semibold text-slate-900">
            {dict.settingsPage.currencySectionTitle}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {dict.settingsPage.currencySectionDesc}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {CURRENCIES.map((code) => {
              const selected = code === primaryCurrency;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onCurrencyChange(code)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-sm transition-colors ${
                    selected
                      ? 'border-emerald-600 bg-emerald-50/70 font-semibold text-slate-900'
                      : 'border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-mono-tabular">{code}</div>
                  <div className="truncate text-xs font-normal text-slate-500">
                    {dict.currencies[code].label}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            {dict.settingsPage.currencyNoRecalcNote}
          </p>
        </section>
      </div>

      {/* Household & Family Members */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900">
          {dict.settingsPage.householdSectionTitle}
        </h3>

        <form onSubmit={handleSaveCabinet} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              {dict.settingsPage.householdNameLabel}
            </label>
            <input
              type="text"
              value={cabinetName}
              onChange={(e) => setCabinetName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
            />
          </div>
          <div className="sm:self-end">
            <button
              type="submit"
              disabled={isSavingCabinet}
              className="min-h-[44px] w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 whitespace-nowrap sm:w-auto"
            >
              {isSavingCabinet ? dict.common.saving : dict.settingsPage.householdSaveButton}
            </button>
          </div>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Users size={16} className="text-slate-500" />
            <span>{dict.settingsPage.familyMembersTitle}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {dict.settingsPage.familyMembersDesc}
          </p>

          <div className="mt-3 flex flex-wrap gap-2 text-sm text-slate-700">
            {familyMembers.map((m, idx) => (
              <span key={m.id} className="inline-flex items-center gap-2">
                {idx > 0 && <span className="text-slate-300" aria-hidden="true">·</span>}
                <span className="font-medium text-slate-800">{m.name}</span>
              </span>
            ))}
          </div>

          <form onSubmit={handleAddMember} className="mt-3 flex gap-2">
            <input
              type="text"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder={dict.settingsPage.addMemberPlaceholder}
              className="min-h-[42px] flex-1 rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={isAddingMember}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
            >
              {isAddingMember ? dict.common.saving : dict.settingsPage.addMemberButton}
            </button>
          </form>
        </div>
      </section>

      {/* Dictionaries Quick Links */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h3 className="text-base font-semibold text-slate-900">
            {dict.settingsPage.dictionariesSectionTitle}
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className="flex min-h-[56px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-slate-50 sm:px-6"
          >
            <div className="flex items-center gap-3">
              <FolderKanban size={18} className="text-slate-500" />
              <span className="text-sm font-medium text-slate-900">
                {dict.settingsPage.manageCategoriesLink}
              </span>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('paymentMethods')}
            className="flex min-h-[56px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-slate-50 sm:px-6"
          >
            <div className="flex items-center gap-3">
              <CreditCard size={18} className="text-slate-500" />
              <span className="text-sm font-medium text-slate-900">
                {dict.settingsPage.managePaymentMethodsLink}
              </span>
            </div>
            <ChevronRight size={18} className="text-slate-400" />
          </button>
        </div>
      </section>

      {/* Export & Storage Notice */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {dict.settingsPage.exportSectionTitle}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {dict.settingsPage.exportSectionDesc}
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              onClick={onExportAllCsv}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Download size={16} />
              <span>{dict.settingsPage.exportAllCsvButton}</span>
            </button>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div>
            <div className="flex items-center gap-2">
              <Database size={16} className="text-slate-500" />
              <h3 className="text-base font-semibold text-slate-900">
                {dict.settingsPage.storageSectionTitle}
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              {isCloudMode
                ? dict.settingsPage.storageCloudNotice
                : dict.settingsPage.storageLocalNotice}
            </p>
          </div>
          {!isCloudMode && (
            <div className="mt-4 flex flex-wrap gap-2">
              {hasDemoTransactions ? (
                <button
                  type="button"
                  onClick={onClearDemo}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                >
                  <Trash2 size={14} />
                  <span>{dict.settingsPage.clearDemoAction}</span>
                </button>
              ) : (
                totalTransactionsCount === 0 && (
                  <button
                    type="button"
                    onClick={onRestoreDemo}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    <span>{dict.settingsPage.loadDemoAction}</span>
                  </button>
                )
              )}
            </div>
          )}
        </section>
      </div>

      {/* Account & Sign Out */}
      {isCloudMode && userEmail && onSignOut && (
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">
              {dict.settingsPage.accountSectionTitle}
            </h3>
            <p className="mt-1 truncate text-sm text-slate-500">
              {dict.settingsPage.accountEmailLabel}:{' '}
              <span className="font-medium text-slate-800">{userEmail}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <LogOut size={16} />
            <span>{dict.auth.signOutButton}</span>
          </button>
        </section>
      )}
    </div>
  );
}
