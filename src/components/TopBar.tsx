import type { RefObject } from 'react';
import { Search, Bell, ChevronDown, LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Breakpoint } from '../hooks/useBreakpoint';
import type { ThemeMode } from '../data/types';
import type { UserProfile } from '../lib/authTypes';
import { getAvatarStyle, getInitials } from '../data/avatar';
import ThemeSwitch from './ThemeSwitch';
import AppwriteStatus from './AppwriteStatus';

interface Props {
  bp: Breakpoint;
  searchRef: RefObject<HTMLInputElement>;
  themeMode: ThemeMode;
  onThemeChange: (m: ThemeMode) => void;
  onOpenMessages: () => void;
  unreadCount: number;
  user: UserProfile;
  onLogout: () => void;
}

function LogoMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M8 9h8M8 12h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
      <path d="M16.5 7.2v3M15 8.7h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    </svg>
  );
}

export default function TopBar({ bp, searchRef, themeMode, onThemeChange, onOpenMessages, unreadCount, user, onLogout }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const isMobile = bp === 'xs' || bp === 'mobile';
  const showSearch = !isMobile;
  const showKbd = bp === 'desktop' || bp === 'wide';
  const showName = !isMobile;

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  const kbdLabel = isMac ? '⌘ K' : 'Ctrl K';
  const initials = user.avatar || getInitials(user.name);
  const avatarStyle = getAvatarStyle(initials);

  return (
    <header className="topbar">
      <div className={`topbar-inner ${isMobile ? 'topbar-mobile' : ''}`}>
        <a className="brand" href="#inicio" aria-label="OpenRed inicio">
          <span className="brand-logo"><LogoMark /></span>
          <span className="brand-name">OpenRed</span>
        </a>

        {showSearch ? (
          <div className="search-wrap">
            <label className="search-field">
              <Search className="search-icon" size={18} aria-hidden="true" />
              <input
                ref={searchRef}
                className="search-input"
                type="search"
                placeholder="Buscar en OpenRed"
                aria-label="Buscar en OpenRed"
              />
              {showKbd && <span className="search-kbd" aria-hidden="true">{kbdLabel}</span>}
            </label>
          </div>
        ) : (
          <div className="mobile-topbar-actions">
            <button className="icon-btn" aria-label="Buscar" onClick={() => searchRef.current?.focus()}>
              <Search size={20} />
            </button>
          </div>
        )}

        <div className="topbar-right">
          <button className="icon-btn" aria-label={unreadCount > 0 ? `Notificaciones, ${unreadCount} nuevas` : 'Notificaciones'} onClick={onOpenMessages}>
            <Bell size={20} />
            {unreadCount > 0 && <span className="notif-dot" aria-hidden="true"></span>}
          </button>

          <div className="user-menu-wrap" ref={menuRef}>
            <button
              className="user-menu-trigger"
              aria-label="Abrir menú de cuenta"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span className="avatar avatar-sm" style={avatarStyle} aria-hidden="true">
                {initials}
              </span>
              {showName && <span className="user-menu-name">{user.name}</span>}
              <ChevronDown size={16} className="user-menu-caret" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div className="menu-popover" role="menu" aria-label="Cuenta y tema">
                <div className="menu-account">
                  <p className="menu-account-name">{user.name}</p>
                  <p className="menu-account-handle">@{user.handle}{user.isGuest ? ' · invitado' : ''}</p>
                </div>
                <div className="menu-divider" />
                <div className="menu-appwrite-status"><AppwriteStatus /></div>
                <div className="menu-divider" />
                <ThemeSwitch value={themeMode} onChange={onThemeChange} />
                <div className="menu-divider" />
                <button type="button" className="menu-item" role="menuitem" onClick={() => { onOpenMessages(); setMenuOpen(false); }}>
                  <Bell size={16} aria-hidden="true" />
                  <span>Mensajes</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={() => { setMenuOpen(false); onLogout(); }}>
                  <LogOut size={16} aria-hidden="true" />
                  <span>{user.isGuest ? 'Salir del modo invitado' : 'Cerrar sesión'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {isMobile && (
          <input ref={searchRef} className="sr-only" type="search" aria-label="Buscar en OpenRed" tabIndex={-1} />
        )}
      </div>
    </header>
  );
}
