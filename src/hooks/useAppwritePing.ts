import { useSyncExternalStore } from 'react';
import { getPingStatus, subscribePing, type PingStatus } from '../lib/appwrite';

export function useAppwritePing(): PingStatus {
  return useSyncExternalStore(subscribePing, getPingStatus, getPingStatus);
}
