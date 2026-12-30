import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { ProfileRow } from '../lib/supabaseApi';
import type { UserProfile } from '../lib/authTypes';

interface AuthContextValue {
  user: UserProfile | null;
  /** true cuando el invitado no tiene sesión anónima de Supabase (solo local) */
  isLocalGuest: boolean;
  loading: boolean;
  isGuest: boolean;
  isConfigured: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (name: string, username: string, email: string, password: string) => Promise<void>;
  loginAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const GUEST_KEY = 'openred-guest';

function makeAvatar(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function normalizeUsername(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 24);
}

function makeLocalGuest(): UserProfile {
  return {
    id: 'guest',
    name: 'Invitado',
    handle: 'invitado',
    avatar: 'IN',
    isGuest: true,
    online: true,
  };
}

function profileFromRow(row: ProfileRow): UserProfile {
  const guest = row.is_guest;
  const name = guest ? 'Invitado' : row.name;
  return {
    id: row.id,
    name,
    handle: guest ? 'invitado' : row.username,
    email: undefined,
    avatar: guest ? 'IN' : row.avatar || makeAvatar(name),
    online: true,
    isGuest: guest,
  };
}

function profileFromAuthUser(authUser: User): UserProfile {
  const meta = authUser.user_metadata || {};
  const guest = Boolean(authUser.is_anonymous || meta.is_guest);
  const name = guest ? 'Invitado' : String(meta.name || authUser.email?.split('@')[0] || 'Usuario');
  return {
    id: authUser.id,
    name,
    handle: guest ? 'invitado' : normalizeUsername(String(meta.username || name)) || 'usuario',
    email: authUser.email,
    avatar: guest ? 'IN' : makeAvatar(name),
    online: true,
    isGuest: guest,
  };
}

function safeGetGuestFlag(): boolean {
  try { return localStorage.getItem(GUEST_KEY) === '1'; } catch { return false; }
}
function safeSetGuestFlag(value: boolean) {
  try { if (value) localStorage.setItem(GUEST_KEY, '1'); else localStorage.removeItem(GUEST_KEY); } catch { /* ignore */ }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLocalGuest, setIsLocalGuest] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadProfile = async (authUser: User | null): Promise<UserProfile | null> => {
      if (!authUser) return null;
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();
      if (data) return profileFromRow(data as ProfileRow);
      return profileFromAuthUser(authUser);
    };

    (async () => {
      if (!isSupabaseConfigured) {
        if (active) {
          if (safeGetGuestFlag()) {
            setUser(makeLocalGuest());
            setIsLocalGuest(true);
          }
          setLoading(false);
        }
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (data.session?.user) {
        setUser(await loadProfile(data.session.user));
        setIsLocalGuest(false);
      } else if (safeGetGuestFlag()) {
        setUser(makeLocalGuest());
        setIsLocalGuest(true);
      }
      if (active) setLoading(false);
    })();

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        safeSetGuestFlag(false);
        setIsLocalGuest(false);
        void loadProfile(session.user).then((profile) => { if (active) setUser(profile); });
      } else if (safeGetGuestFlag()) {
        setUser(makeLocalGuest());
        setIsLocalGuest(true);
      } else {
        setUser(null);
        setIsLocalGuest(false);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const login = async (identifier: string, password: string) => {
    if (!isSupabaseConfigured) throw new Error('Configura Supabase en el archivo .env para iniciar sesión.');
    const value = identifier.trim();

    if (value.includes('@')) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: value.toLowerCase(),
        password,
      });
      if (error) throw error;
      setUser(await loadProfileOrFallback(data.user));
      safeSetGuestFlag(false);
      setIsLocalGuest(false);
      return;
    }

    // Usuario + contraseña: la Edge Function valida la contraseña sin exponer correos
    const { data, error } = await supabase.functions.invoke<{
      access_token?: string;
      refresh_token?: string;
      error?: string;
    }>('resolve-username', {
      body: { username: normalizeUsername(value), password },
    });
    if (error || !data?.access_token || !data?.refresh_token) {
      throw new Error(data?.error || 'No se pudo iniciar sesión por usuario. Verifica que la función resolve-username esté desplegada.');
    }
    const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    });
    if (sessionError || !sessionData.user) throw sessionError || new Error('No se pudo abrir la sesión.');
    setUser(await loadProfileOrFallback(sessionData.user));
    safeSetGuestFlag(false);
    setIsLocalGuest(false);
  };

  const register = async (name: string, username: string, email: string, password: string) => {
    if (!isSupabaseConfigured) throw new Error('Configura Supabase en el archivo .env para crear una cuenta.');
    const cleanName = name.trim();
    const cleanUsername = normalizeUsername(username);
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) throw new Error('Escribe tu nombre.');
    if (!cleanUsername || cleanUsername.length < 3) throw new Error('El usuario debe tener al menos 3 caracteres (letras, números o guion bajo).');
    if (!cleanEmail.includes('@')) throw new Error('Escribe un correo válido.');
    if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');

    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', cleanUsername)
      .limit(1);
    if (existing && existing.length > 0) {
      throw new Error('Ese nombre de usuario ya está en uso.');
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { name: cleanName, username: cleanUsername } },
    });
    if (error) throw error;
    if (!data.session || !data.user) {
      throw new Error('Revisa tu correo para confirmar la cuenta antes de entrar.');
    }
    setUser(await loadProfileOrFallback(data.user));
    safeSetGuestFlag(false);
    setIsLocalGuest(false);
  };

  const loginAsGuest = async () => {
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.auth.signInAnonymously({
          options: { data: { name: 'Invitado', is_guest: true } },
        });
        if (!error && data.user) {
          setUser(await loadProfileOrFallback(data.user));
          safeSetGuestFlag(false);
          setIsLocalGuest(false);
          return;
        }
      } catch { /* fallback a invitado local */ }
    }
    safeSetGuestFlag(true);
    setUser(makeLocalGuest());
    setIsLocalGuest(true);
  };

  const logout = async () => {
    safeSetGuestFlag(false);
    if (isSupabaseConfigured) {
      try { await supabase.auth.signOut(); } catch { /* ignore */ }
    }
    setUser(null);
    setIsLocalGuest(false);
  };

  async function loadProfileOrFallback(authUser: User): Promise<UserProfile> {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();
    return data ? profileFromRow(data as ProfileRow) : profileFromAuthUser(authUser);
  }

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isLocalGuest,
    loading,
    isGuest: !!user?.isGuest,
    isConfigured: isSupabaseConfigured,
    login,
    register,
    loginAsGuest,
    logout,
  }), [user, isLocalGuest, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
