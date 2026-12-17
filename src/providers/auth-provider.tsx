import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';

import { backendConfigured, supabase } from '@/lib/supabase';

/**
 * Oturum durumunu uygulama genelinde tutar. Kayıt/giriş Supabase Auth ile yapılır;
 * şifreler uygulamada veya cihazda saklanmaz, yalnızca oturum belirteci saklanır.
 */

type AuthResult = { ok: true; needsEmailConfirmation?: boolean } | { ok: false; message: string };

type AuthContextValue = {
  /** Backend (Supabase) ayarları yapılmış mı? */
  configured: boolean;
  /** Oturum ilk kez okunuyor mu? */
  loading: boolean;
  session: Session | null;
  email: string | null;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Supabase hata iletilerini anlaşılır Türkçeye çevirir. */
function translateError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes('invalid login credentials')) return 'E-posta veya şifre hatalı.';
  if (text.includes('already registered') || text.includes('already been registered'))
    return 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.';
  if (text.includes('password') && text.includes('at least')) return 'Şifre en az 6 karakter olmalı.';
  if (text.includes('email not confirmed')) return 'E-postanı henüz onaylamadın. Gelen kutundaki bağlantıya dokun.';
  if (text.includes('rate limit') || text.includes('too many')) return 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.';
  if (text.includes('network') || text.includes('fetch')) return 'Bağlantı sorunu. İnternetini kontrol edip tekrar dene.';
  if (text.includes('invalid') && text.includes('email')) return 'Geçerli bir e-posta adresi gir.';
  return 'İşlem tamamlanamadı. Lütfen tekrar dene.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(backendConfigured);

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session);
      })
      .catch(() => {
        // Oturum okunamazsa giriş yapılmamış sayılır.
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signUp = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return { ok: false, message: 'Hesap sistemi henüz ayarlanmadı.' };
    try {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) return { ok: false, message: translateError(error.message) };
      return { ok: true, needsEmailConfirmation: !data.session };
    } catch {
      return { ok: false, message: 'Bağlantı sorunu. İnternetini kontrol edip tekrar dene.' };
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return { ok: false, message: 'Hesap sistemi henüz ayarlanmadı.' };
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return { ok: false, message: translateError(error.message) };
      return { ok: true };
    } catch {
      return { ok: false, message: 'Bağlantı sorunu. İnternetini kontrol edip tekrar dene.' };
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    try {
      await supabase.auth.signOut();
    } catch {
      // Çıkış başarısız olsa bile yerel oturum temizlenir.
      setSession(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        configured: backendConfigured,
        loading,
        session,
        email: session?.user.email ?? null,
        signUp,
        signIn,
        signOut,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth yalnızca AuthProvider içinde kullanılabilir.');
  }
  return context;
}
