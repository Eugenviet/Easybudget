import type { ReactNode } from 'react';
import {
  CreditCard,
  FolderKanban,
  History,
  LayoutDashboard,
  LogOut,
  Plus,
  PlusCircle,
  Settings,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { TranslationDictionary } from '../i18n/types';
import type { AppSection, Currency, Language } from '../types/budget';
import { LanguageSwitcher } from './LanguageSwitcher';

interface AppShellProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  primaryCurrency: Currency;
  householdName: string;
  userEmail?: string;
  isOwner?: boolean;
  onSignOut?: () => void;
  dict: TranslationDictionary;
  children: ReactNode;
}

export function AppShell({
  activeSection,
  onNavigate,
  language,
  onLanguageChange,
  primaryCurrency,
  householdName,
  userEmail,
  isOwner = false,
  onSignOut,
  dict,
  children,
}: AppShellProps) {
  const navItems: Array<{
    id: AppSection;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: dict.nav.dashboard, icon: LayoutDashboard },
    { id: 'add', label: dict.nav.addExpense, icon: PlusCircle },
    { id: 'history', label: dict.nav.history, icon: History },
    { id: 'categories', label: dict.nav.categories, icon: FolderKanban },
    { id: 'paymentMethods', label: dict.nav.paymentMethods, icon: CreditCard },
    { id: 'settings', label: dict.nav.settings, icon: Settings },
    ...(isOwner ? [{ id: 'admin' as AppSection, label: dict.nav.admin, icon: ShieldCheck }] : []),
  ];

  const currentNavLabel =
    navItems.find((item) => item.id === activeSection)?.label ?? dict.nav.dashboard;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-slate-200 md:bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Wallet size={18} />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            {dict.app.name}
          </span>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={() => onNavigate('add')}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99] whitespace-nowrap"
          >
            <Plus size={18} />
            <span>{dict.nav.addExpense}</span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  size={18}
                  className={isActive ? 'text-emerald-600' : 'text-slate-400'}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
          <div className="truncate font-medium text-slate-700">{householdName}</div>
          <div className="mt-1 flex items-center gap-1.5">
            <span>{dict.app.primaryCurrencyLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular font-semibold text-slate-800">
              {primaryCurrency}
            </span>
          </div>
          {userEmail && onSignOut && (
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <span className="truncate text-[11px] text-slate-500" title={userEmail}>
                {userEmail}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                title={dict.auth.signOutButton}
                aria-label={dict.auth.signOutButton}
              >
                <LogOut size={15} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar (non-sticky so sticky cap stays < 10%) */}
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Wallet size={15} />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              {dict.app.name}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                  activeSection === 'admin'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
                aria-label={dict.nav.admin}
                title={dict.nav.admin}
              >
                <ShieldCheck size={17} />
              </button>
            )}
            <span className="font-mono-tabular text-xs font-medium text-slate-500">
              {primaryCurrency}
            </span>
            <LanguageSwitcher
              language={language}
              onChange={onLanguageChange}
              compact
            />
          </div>
        </header>

        {/* Desktop Top Header */}
        <header className="hidden h-16 items-center justify-between gap-8 border-b border-slate-200 bg-white px-8 md:flex">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium text-slate-500">{householdName}</span>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <h1 className="font-semibold text-slate-900 whitespace-nowrap">
              {currentNavLabel}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <LanguageSwitcher language={language} onChange={onLanguageChange} />
            {activeSection !== 'add' && (
              <button
                type="button"
                onClick={() => onNavigate('add')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <Plus size={16} />
                <span>{dict.nav.addExpense}</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb Navigation */}
      <nav
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
        aria-label="Mobile Navigation"
      >
        <div className="grid h-16 grid-cols-5 items-center px-1">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg transition-colors ${
              activeSection === 'dashboard'
                ? 'text-emerald-600'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard size={20} />
            <span className="max-w-full truncate px-1 text-[10px] font-medium">
              {dict.nav.dashboard}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('history')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg transition-colors ${
              activeSection === 'history'
                ? 'text-emerald-600'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <History size={20} />
            <span className="max-w-full truncate px-1 text-[10px] font-medium">
              {dict.nav.history}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('add')}
            className="flex min-h-[48px] flex-col items-center justify-center"
            aria-label={dict.nav.addExpense}
          >
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm transition-transform active:scale-95 ${
                activeSection === 'add'
                  ? 'bg-slate-900 text-white'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              <Plus size={22} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('categories')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg transition-colors ${
              activeSection === 'categories' || activeSection === 'paymentMethods'
                ? 'text-emerald-600'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <FolderKanban size={20} />
            <span className="max-w-full truncate px-1 text-[10px] font-medium">
              {dict.nav.categories}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg transition-colors ${
              activeSection === 'settings'
                ? 'text-emerald-600'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Settings size={20} />
            <span className="max-w-full truncate px-1 text-[10px] font-medium">
              {dict.nav.settings}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
