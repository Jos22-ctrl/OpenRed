import { createContext, useContext } from 'react';

export type NavKey = 'inicio' | 'explorar' | 'mensajes' | 'llamadas' | 'perfil';

export interface AppContextValue {
  activeNav: NavKey;
  setActiveNav: (k: NavKey) => void;
  focusComposer: () => void;
  openMessages: () => void;
  announce: (msg: string) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppContext');
  return ctx;
}
