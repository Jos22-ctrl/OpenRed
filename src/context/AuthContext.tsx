import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { account, databases, appwriteConfig, isAppwriteConfigured, hasUsersCollection, ID, Query } from '../lib/appwrite';
import type { UserProfile } from '../lib/authTypes';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isGuest: boolean;
  isConfigured: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (name: string, username: string, email: string, password: string) => Promise<void>;
  loginAsGuest: () => void;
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
    .replace(/[^a-z0-9_\.]/g, '')
    .slice(0, 24);
}

function makeGuest(): UserProfile {
  return {
    id: 'guest',
    name: 'Invitado',
    handle: 'invitado',
    avatar: 'IN',
    isGuest: true,
    online: true,
  };
}

function profileFromDoc(doc: any): UserProfile {
  const name = doc.name || doc.username || 'Usuario';
  return {
    id: doc.$id || doc.userId || doc.id,
    name,
    handle: doc.username || doc.handle || 'usuario',
    email: doc.email,
    avatar: doc.avatar || makeAvatar(name),
    online: true,
    isGuest: false,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      // Restore guest mode
      try {
        if (localStorage.getItem(GUEST_KEY) === '1') {
          if (mounted) { setUser(makeGuest()); setLoading(false); }
          return;
        }
      } catch { /* ignore */ }

      if (!isAppwriteConfigured) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const acc = await account.get();
        const profile = await fetchProfileByUserId(acc.$id, acc);
        if (mounted) setUser(profile);
      } catch {
        if (mounted) setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  async function fetchProfileByUserId(userId: string, acc?: { name?: string; email?: string }): Promise<UserProfile> {
    const { databaseId, usersCollectionId } = appwriteConfig;
    if (!databaseId || !usersCollectionId) {
      const name = acc?.name || 'Usuario';
      return { id: userId, name, handle: normalizeUsername(name) || 'usuario', email: acc?.email, avatar: makeAvatar(name), online: true };
    }
    try {
      const res = await databases.listDocuments(databaseId, usersCollectionId, [
        Query.equal('userId', userId),
        Query.limit(1),
      ]);
      if (res.documents.length > 0) return profileFromDoc(res.documents[0]);
    } catch {
      // fall back to account info
    }
    const name = acc?.name || 'Usuario';
    return { id: userId, name, handle: normalizeUsername(name) || 'usuario', email: acc?.email, avatar: makeAvatar(name), online: true };
  }

  async function resolveEmail(identifier: string): Promise<string> {
    const value = identifier.trim();
    if (value.includes('@')) return value.toLowerCase();
    const { databaseId, usersCollectionId } = appwriteConfig;
    if (!databaseId || !usersCollectionId) {
      throw new Error('Para iniciar sesión por usuario, configura la colección users (VITE_APPWRITE_DATABASE_ID y VITE_APPWRITE_USERS_COLLECTION_ID). Por ahora usa tu correo.');
    }
    const username = normalizeUsername(value);
    const res = await databases.listDocuments(databaseId, usersCollectionId, [
      Query.equal('username', username),
      Query.limit(1),
    ]);
    if (res.documents.length === 0) {
      throw new Error('No se encontró una cuenta con ese usuario.');
    }
    const doc: any = res.documents[0];
    if (!doc.email) throw new Error('Esta cuenta no tiene un correo asociado.');
    return String(doc.email).toLowerCase();
  }

  const login = async (identifier: string, password: string) => {
    if (!isAppwriteConfigured) throw new Error('Appwrite no está configurado.');
    const email = await resolveEmail(identifier);
    // clear any existing session
    try { await account.deleteSession('current'); } catch { /* no session */ }
    await account.createEmailPasswordSession(email, password);
    const acc = await account.get();
    const profile = await fetchProfileByUserId(acc.$id, acc);
    try { localStorage.removeItem(GUEST_KEY); } catch {}
    setUser(profile);
  };

  const register = async (name: string, username: string, email: string, password: string) => {
    if (!isAppwriteConfigured) throw new Error('Appwrite no está configurado.');
    const cleanName = name.trim();
    const cleanUsername = normalizeUsername(username);
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) throw new Error('Escribe tu nombre.');
    if (!cleanUsername || cleanUsername.length < 3) throw new Error('El usuario debe tener al menos 3 caracteres (letras, números o guion bajo).');
    if (!cleanEmail.includes('@')) throw new Error('Escribe un correo válido.');
    if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');

    const { databaseId, usersCollectionId } = appwriteConfig;
    const canStoreProfile = hasUsersCollection;

    if (canStoreProfile) {
      // Ensure username is unique
      const existing = await databases.listDocuments(databaseId!, usersCollectionId!, [
        Query.equal('username', cleanUsername),
        Query.limit(1),
      ]);
      if (existing.documents.length > 0) {
        throw new Error('Ese nombre de usuario ya está en uso.');
      }
    }

    const acc = await account.create(ID.unique(), cleanEmail, password, cleanName);
    try { await account.deleteSession('current'); } catch { /* ignore */ }
    await account.createEmailPasswordSession(cleanEmail, password);

    if (canStoreProfile) {
      try {
        await databases.createDocument(databaseId!, usersCollectionId!, ID.unique(), {
          userId: acc.$id,
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          avatar: makeAvatar(cleanName),
        });
      } catch (err) {
        console.warn('[OpenRed] No se pudo guardar el perfil en Appwrite:', err);
      }
    }

    const profile: UserProfile = {
      id: acc.$id,
      name: cleanName,
      handle: cleanUsername,
      email: cleanEmail,
      avatar: makeAvatar(cleanName),
      online: true,
      isGuest: false,
    };
    try { localStorage.removeItem(GUEST_KEY); } catch {}
    setUser(profile);
  };

  const loginAsGuest = () => {
    try { localStorage.setItem(GUEST_KEY, '1'); } catch {}
    setUser(makeGuest());
  };

  const logout = async () => {
    try { localStorage.removeItem(GUEST_KEY); } catch {}
    if (isAppwriteConfigured) {
      try { await account.deleteSession('current'); } catch { /* ignore */ }
    }
    setUser(null);
  };

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    isGuest: !!user?.isGuest,
    isConfigured: isAppwriteConfigured,
    login,
    register,
    loginAsGuest,
    logout,
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
