import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';
import { AppContext, type NavKey } from './data/appContext';
import { conversations as initialConversations, trends } from './data/sampleData';
import type { Post, FeedTab } from './data/types';
import { useTheme } from './hooks/useTheme';
import { useBreakpoint } from './hooks/useBreakpoint';
import { useAuth } from './context/AuthContext';
import TopBar from './components/TopBar';
import SideNav from './components/SideNav';
import BottomNav from './components/BottomNav';
import WelcomeBanner from './components/WelcomeBanner';
import Composer from './components/Composer';
import FeedTabs from './components/FeedTabs';
import PostCard from './components/PostCard';
import MessagesPanel from './components/MessagesPanel';
import TrendsPanel from './components/TrendsPanel';
import AuthScreen from './components/AuthScreen';
import { MessageSquare, Phone, Video, Search } from 'lucide-react';

export default function App() {
  const { user, loading, logout } = useAuth();
  const { mode, setMode } = useTheme();
  const bp = useBreakpoint();
  const [activeNav, setActiveNav] = useState<NavKey>('inicio');
  const [tab, setTab] = useState<FeedTab>('para-ti');
  const [posts, setPosts] = useState<Post[]>([]);
  const [followingPosts] = useState<Post[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const [mobilePanel, setMobilePanel] = useState<'none' | 'messages' | 'trends'>('none');
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const announce = useCallback((msg: string) => {
    setAnnouncement('');
    window.setTimeout(() => setAnnouncement(msg), 20);
  }, []);

  const focusComposer = useCallback(() => {
    setActiveNav('inicio');
    window.setTimeout(() => composerRef.current?.focus(), 60);
  }, []);

  const openMessages = useCallback(() => {
    setActiveNav('mensajes');
    if (bp === 'xs' || bp === 'mobile' || bp === 'tabletV') {
      setMobilePanel('messages');
    }
  }, [bp]);

  // Ctrl/Cmd+K focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handlePublish = useCallback((text: string, voice?: { durationSec: number; src?: string }) => {
    if (!user) return;
    const newPost: Post = {
      id: 'p-' + Date.now(),
      author: {
        id: user.id,
        name: user.name,
        handle: user.handle,
        avatar: user.avatar,
        online: true,
        isGuest: user.isGuest,
      },
      timeLabel: 'Ahora',
      text,
      voice: voice ? { id: 'v-' + Date.now(), durationSec: voice.durationSec, src: voice.src } : undefined,
      replies: 0,
      reposts: 0,
      likes: 0,
      liked: false,
      reposted: false,
      saved: false,
    };
    setPosts((prev) => [newPost, ...prev]);
    announce('Publicación compartida.');
  }, [announce, user]);

  const toggleLike = useCallback((id: string) => {
    setPosts((prev) => prev.map((p) => p.id === id ? { ...p, liked: !p.liked, likes: p.liked ? p.likes - 1 : p.likes + 1 } : p));
  }, []);
  const toggleRepost = useCallback((id: string) => {
    setPosts((prev) => prev.map((p) => p.id === id ? { ...p, reposted: !p.reposted, reposts: p.reposted ? p.reposts - 1 : p.reposts + 1 } : p));
  }, []);
  const toggleSave = useCallback((id: string) => {
    setPosts((prev) => prev.map((p) => p.id === id ? { ...p, saved: !p.saved } : p));
    announce('Guardado actualizado.');
  }, [announce]);

  const handleLogout = useCallback(async () => {
    await logout();
    setPosts([]);
    setActiveNav('inicio');
    setMobilePanel('none');
    announce('Sesión cerrada.');
  }, [logout, announce]);

  if (loading) {
    return (
      <div className="app-loading" aria-busy="true" aria-live="polite">
        <div className="app-loading-card">
          <div className="app-loading-logo" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M8 9h8M8 12h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </div>
          <p className="app-loading-text">Cargando OpenRed…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const isMobile = bp === 'xs' || bp === 'mobile';
  const isTabletV = bp === 'tabletV';
  const isTabletH = bp === 'tabletH';
  const isDesktop = bp === 'desktop' || bp === 'wide';
  const isRail = isTabletV || isTabletH;
  const showRightPanel = isTabletH || isDesktop;
  const showSideNav = isDesktop;
  const showRail = isRail;
  const showBottomNav = isMobile;
  const unreadCount = initialConversations.filter((c) => c.unread).length;

  const visiblePosts = tab === 'para-ti' ? posts : followingPosts;

  return (
    <AppContext.Provider value={{ activeNav, setActiveNav, focusComposer, openMessages, announce }}>
      <div className="app-root" data-bp={bp}>
        <a className="skip-link" href="#main-feed">Saltar al contenido</a>

        <TopBar
          bp={bp}
          searchRef={searchRef}
          themeMode={mode}
          onThemeChange={setMode}
          onOpenMessages={openMessages}
          unreadCount={unreadCount}
          user={user}
          onLogout={handleLogout}
        />

        <div className={`app-shell ${showSideNav ? 'has-sidenav' : ''} ${showRail ? 'has-rail' : ''} ${showRightPanel ? 'has-panel' : ''}`}>
          {showSideNav && (
            <SideNav active={activeNav} onNavigate={setActiveNav} onNewPost={focusComposer} unreadCount={unreadCount} />
          )}
          {showRail && (
            <SideNav rail active={activeNav} onNavigate={(k) => { setActiveNav(k); if (k === 'mensajes') setMobilePanel('messages'); }} onNewPost={focusComposer} unreadCount={unreadCount} />
          )}

          <main id="main-feed" className="main-col" aria-label="Inicio">
            <div className="feed-inner">
              <div className="page-heading">
                <h1 className="page-title">Inicio</h1>
                <div className="community-pill" aria-label="Comunidad en línea">
                  <span className="community-dot" aria-hidden="true"></span>
                  <span>Comunidad en línea</span>
                </div>
              </div>

              <WelcomeBanner bp={bp} />

              <Composer ref={composerRef} onPublish={handlePublish} user={user} />

              {isMobile && (
                <div className="mobile-quick-row" aria-label="Accesos rápidos">
                  <button className="mobile-quick-btn" type="button" onClick={openMessages}>
                    <MessageSquare size={18} aria-hidden="true" />
                    <span>Mensajes</span>
                    {unreadCount > 0 && <span className="mobile-quick-dot" aria-label={`${unreadCount} nuevos`}></span>}
                  </button>
                  <button className="mobile-quick-btn" type="button" onClick={() => announce('Llamadas: disponible pronto en esta demo.') }>
                    <Phone size={18} aria-hidden="true" />
                    <span>Llamar</span>
                  </button>
                  <button className="mobile-quick-btn" type="button" onClick={() => announce('Videollamadas: disponible pronto en esta demo.') }>
                    <Video size={18} aria-hidden="true" />
                    <span>Videollamada</span>
                  </button>
                </div>
              )}

              <FeedTabs active={tab} onChange={setTab} />

              <div className="feed-list" aria-label="Publicaciones">
                {visiblePosts.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon" aria-hidden="true">
                      <Search size={28} />
                    </div>
                    <h2 className="empty-title">{tab === 'para-ti' ? 'Todavía no hay publicaciones' : 'Aún no sigues a nadie'}</h2>
                    <p className="empty-text">
                      {tab === 'para-ti'
                        ? 'Sé la primera persona en compartir una idea o una nota de voz.'
                        : 'Cuando sigas a personas, verás sus publicaciones aquí.'}
                    </p>
                    {tab === 'siguiendo' && (
                      <button className="btn-primary empty-cta" type="button" onClick={() => { setTab('para-ti'); announce('Explora la pestaña Para ti.'); }}>
                        Explorar
                      </button>
                    )}
                  </div>
                ) : (
                  visiblePosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      onLike={() => toggleLike(post.id)}
                      onRepost={() => toggleRepost(post.id)}
                      onSave={() => toggleSave(post.id)}
                      onReply={() => { focusComposer(); announce(`Respondiendo a @${post.author.handle}.`); }}
                    />
                  ))
                )}
              </div>
            </div>
          </main>

          {showRightPanel && (
            <aside className="right-panel" aria-label="Tu comunidad">
              <p className="panel-eyebrow">TU COMUNIDAD</p>
              <MessagesPanel conversations={initialConversations} selectedName={user.name.split(' ')[0]} />
              <div className="panel-spacer" />
              <TrendsPanel trends={trends} />
              <footer className="panel-footer">
                <p className="panel-footer-links">
                  <button type="button" className="footer-link">Normas de la comunidad</button>
                  <span aria-hidden="true"> · </span>
                  <button type="button" className="footer-link">Privacidad</button>
                  <span aria-hidden="true"> · </span>
                  <button type="button" className="footer-link">Ayuda</button>
                </p>
                <p className="panel-footer-copy">© 2026 OpenRed · Hecho en Guatemala 💙</p>
              </footer>
            </aside>
          )}
        </div>

        {/* Mobile/tablet drawer for messages */}
        {!showRightPanel && mobilePanel === 'messages' && (
          <div className="drawer-overlay" role="dialog" aria-modal="true" aria-label="Mensajes">
            <button className="drawer-backdrop" aria-label="Cerrar" onClick={() => setMobilePanel('none')} />
            <div className="drawer-sheet">
              <div className="drawer-header">
                <h2 className="drawer-title">Tu comunidad</h2>
                <button className="icon-btn" onClick={() => setMobilePanel('none')} aria-label="Cerrar panel">
                  <span aria-hidden="true">×</span>
                </button>
              </div>
              <div className="drawer-body">
                <MessagesPanel conversations={initialConversations} selectedName={user.name.split(' ')[0]} />
                <div className="panel-spacer" />
                <TrendsPanel trends={trends} />
              </div>
            </div>
          </div>
        )}

        {showBottomNav && <BottomNav active={activeNav} onNavigate={setActiveNav} unreadCount={unreadCount} />}

        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
      </div>
    </AppContext.Provider>
  );
}
