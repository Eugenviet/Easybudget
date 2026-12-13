import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, requireSupabaseClient, supabase } from '../lib/supabase';
import type { Language } from '../types/budget';

const UI_LANGUAGE_STORAGE_KEY = 'easybudget_ui_language';

export function getSavedUiLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(UI_LANGUAGE_STORAGE_KEY);
    if (saved === 'ru' || saved === 'vi' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'ru';
}

export function saveUiLanguage(language: Language): void {
  try {
    window.localStorage.setItem(UI_LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Ignore storage access errors
  }
}

export interface SignUpParams {
  email: string;
  password: string;
  displayName?: string;
  language: Language;
}

export interface SignUpResult {
  user: User | null;
  session: Session | null;
  needsEmailConfirmation: boolean;
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured() || !supabase) {
    return null;
  }
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    throw error;
  }
  return data.session ?? null;
}

export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void
): () => void {
  if (!isSupabaseConfigured() || !supabase) {
    return () => {};
  }
  const { data } = supabase.auth.onAuthStateChange(callback);
  return () => {
    data.subscription.unsubscribe();
  };
}

export async function signInWithPassword(
  email: string,
  password: string
): Promise<{ user: User; session: Session }> {
  const client = requireSupabaseClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    throw error;
  }
  if (!data.session || !data.user) {
    throw new Error('Authentication succeeded without an active session');
  }
  return { user: data.user, session: data.session };
}

export async function signUpWithEmail(params: SignUpParams): Promise<SignUpResult> {
  const client = requireSupabaseClient();
  const cleanEmail = params.email.trim();
  const fallbackName = cleanEmail.split('@')[0] || 'User';
  const cleanDisplayName = params.displayName?.trim() || fallbackName;

  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      data: {
        display_name: cleanDisplayName,
        preferred_language: params.language,
      },
    },
  });

  if (error) {
    throw error;
  }

  // When email confirmation is enabled in Supabase Auth, session is null until confirmed
  const needsEmailConfirmation = Boolean(data.user && !data.session);

  return {
    user: data.user ?? null,
    session: data.session ?? null,
    needsEmailConfirmation,
  };
}

export async function signOut(): Promise<void> {
  if (!isSupabaseConfigured() || !supabase) {
    return;
  }
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
}
