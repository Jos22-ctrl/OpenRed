import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/supabase';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const publishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

/** Nunca se usa ni se expone service_role en el frontend. */
export const isSupabaseConfigured = Boolean(url && publishableKey);

/** Cliente único de Supabase para toda la aplicación. */
export const supabase: SupabaseClient<Database> = createClient<Database>(
  url || 'https://placeholder.supabase.co',
  publishableKey || 'placeholder-publishable-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

/** Comprobación ligera de conexión al arrancar (una sola vez). */
export type BackendStatus = 'loading' | 'ok' | 'error';

let pingStatus: BackendStatus = 'loading';
const pingListeners = new Set<(status: BackendStatus) => void>();
let pingPromise: Promise<boolean> | null = null;

export function getBackendStatus(): BackendStatus {
  return pingStatus;
}

export function subscribeBackendStatus(listener: (status: BackendStatus) => void): () => void {
  pingListeners.add(listener);
  return () => { pingListeners.delete(listener); };
}

function setBackendStatus(status: BackendStatus) {
  pingStatus = status;
  pingListeners.forEach((listener) => listener(status));
}

export function pingBackend(): Promise<boolean> {
  if (!isSupabaseConfigured) {
    setBackendStatus('error');
    return Promise.resolve(false);
  }
  if (!pingPromise) {
    pingPromise = (async () => {
      try {
        const { error } = await supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true });
        if (error) throw error;
        setBackendStatus('ok');
        console.info('[OpenRed] Supabase conectado');
        return true;
      } catch (err: unknown) {
        setBackendStatus('error');
        console.warn('[OpenRed] Supabase ping falló:', err);
        return false;
      }
    })();
  }
  return pingPromise;
}
