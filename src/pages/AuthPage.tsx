import { useState, type FormEvent } from 'react';
import { CheckCircle2, Lock, Mail, User as UserIcon, Wallet } from 'lucide-react';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { getDictionary } from '../i18n';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  saveUiLanguage,
  signInWithPassword,
  signUpWithEmail,
} from '../services/authService';
import {
  ensureUserHouseholdInitialized,
  HouseholdBootstrapError,
  type BootstrapResult,
} from '../services/householdBootstrapService';
import type { Language } from '../types/budget';

interface AuthPageProps {
  language: Language;
  onLanguageChange: (language: Language) => void;
  onAuthenticated?: (result: BootstrapResult) => void;
}

type AuthMode = 'signin' | 'signup';

export function AuthPage({
  language,
  onLanguageChange,
  onAuthenticated,
}: AuthPageProps) {
  const dict = getDictionary(language);
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [diagnosticDetails, setDiagnosticDetails] = useState('');
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const handleLanguageSwitch = (nextLang: Language) => {
    saveUiLanguage(nextLang);
    onLanguageChange(nextLang);
  };

  const mapAuthError = (err: unknown): string => {
    if (err instanceof HouseholdBootstrapError) {
      return `${dict.auth.errors.bootstrapFailed} (${err.step}): ${err.message}`;
    }
    const msg = err instanceof Error ? err.message : String(err ?? '');
    if (/invalid login credentials/i.test(msg)) {
      return dict.auth.errors.invalidCredentials;
    }
    if (/email not confirmed/i.test(msg)) {
      return dict.auth.errors.emailNotConfirmed;
    }
    if (/user already registered|already been registered/i.test(msg)) {
      return dict.auth.errors.userAlreadyRegistered;
    }
    return msg || dict.auth.errors.genericAuthError;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setDiagnosticDetails('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage(dict.auth.errors.invalidEmail);
      return;
    }
    if (password.length < 6) {
      setErrorMessage(dict.auth.errors.passwordTooShort);
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'signin') {
        const { user } = await signInWithPassword(cleanEmail, password);
        const bootstrapResult = await ensureUserHouseholdInitialized(user, language);
        onAuthenticated?.(bootstrapResult);
      } else {
        const result = await signUpWithEmail({
          email: cleanEmail,
          password,
          displayName,
          language,
        });

        if (result.needsEmailConfirmation || !result.session || !result.user) {
          setNeedsConfirmation(true);
          return;
        }

        const bootstrapResult = await ensureUserHouseholdInitialized(result.user, language);
        onAuthenticated?.(bootstrapResult);
      }
    } catch (err) {
      setErrorMessage(mapAuthError(err));
      if (err instanceof HouseholdBootstrapError) {
        const parts = [
          `step=${err.step}`,
          err.householdId ? `householdId=${err.householdId}` : '',
          err.supabaseCode ? `code=${err.supabaseCode}` : '',
          err.isRlsError ? 'rls=true' : '',
          err.supabaseHint ? `hint=${err.supabaseHint}` : '',
        ].filter(Boolean);
        setDiagnosticDetails(parts.join(' · '));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-6 sm:px-6">
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-md items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Wallet size={18} />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            {dict.app.name}
          </span>
        </div>

        <LanguageSwitcher language={language} onChange={handleLanguageSwitch} compact />
      </div>

      {/* Main Card */}
      <div className="mx-auto my-8 w-full max-w-md">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          {!configured && (
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
              {dict.auth.notConfiguredNotice}
            </div>
          )}

          {needsConfirmation ? (
            <div className="space-y-5 py-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={24} />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  {dict.auth.emailConfirmationTitle}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {dict.auth.emailConfirmationMessage}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNeedsConfirmation(false);
                  setMode('signin');
                  setErrorMessage('');
                }}
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
              >
                {dict.auth.backToSignIn}
              </button>
            </div>
          ) : (
            <>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  {mode === 'signin' ? dict.auth.signInTitle : dict.auth.signUpTitle}
                </h1>
                <p className="mt-1 text-sm text-slate-500">{dict.auth.subtitle}</p>
              </div>

              {/* Segmented Tabs */}
              <div className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMessage('');
                    setDiagnosticDetails('');
                  }}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {dict.auth.signInTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMessage('');
                    setDiagnosticDetails('');
                  }}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {dict.auth.signUpTab}
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    <div className="font-medium">{errorMessage}</div>
                    {diagnosticDetails && (
                      <div className="font-mono-tabular mt-1 text-[11px] text-red-600">
                        {diagnosticDetails}
                      </div>
                    )}
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-display-name"
                      className="mb-1.5 block text-xs font-medium text-slate-600"
                    >
                      {dict.auth.displayNameLabel}{' '}
                      <span className="font-normal text-slate-400">
                        ({dict.common.optional})
                      </span>
                    </label>
                    <div className="relative">
                      <UserIcon
                        size={16}
                        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        id="auth-display-name"
                        type="text"
                        autoComplete="name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={dict.auth.displayNamePlaceholder}
                        className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50/50 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    {dict.auth.emailLabel} *
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={dict.auth.emailPlaceholder}
                      className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50/50 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:bg-white"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1.5 block text-xs font-medium text-slate-600"
                  >
                    {dict.auth.passwordLabel} *
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="auth-password"
                      type="password"
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={dict.auth.passwordPlaceholder}
                      className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-slate-50/50 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition-colors focus:border-emerald-600 focus:bg-white"
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !configured}
                  className="flex min-h-[50px] w-full items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {isSubmitting
                    ? mode === 'signin'
                      ? dict.auth.signingIn
                      : dict.auth.signingUp
                    : mode === 'signin'
                      ? dict.auth.signInButton
                      : dict.auth.signUpButton}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-md text-center text-xs text-slate-400">
        {dict.app.name}
      </div>
    </div>
  );
}
