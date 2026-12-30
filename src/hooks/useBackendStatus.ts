import { useSyncExternalStore } from 'react';
import { getBackendStatus, subscribeBackendStatus, type BackendStatus } from '../lib/supabase';

export function useBackendStatus(): BackendStatus {
  return useSyncExternalStore(subscribeBackendStatus, getBackendStatus, getBackendStatus);
}
