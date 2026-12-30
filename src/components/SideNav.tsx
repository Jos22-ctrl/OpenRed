import { Home, Compass, MessageSquare, Phone, User, Pencil, AudioLines } from 'lucide-react';
import type { NavKey } from '../data/appContext';

interface Props {
  active: NavKey;
  onNavigate: (k: NavKey) => void;
  onNewPost: () => void;
  unreadCount: number;
  rail?: boolean;
}

const items: { key: NavKey; label: string; Icon: typeof Home }[] = [
  { key: 'inicio', label: 'Inicio', Icon: Home },
  { key: 'explorar', label: 'Explorar', Icon: Compass },
  { key: 'mensajes', label: 'Mensajes', Icon: MessageSquare },
  { key: 'llamadas', label: 'Llamadas', Icon: Phone },
  { key: 'perfil', label: 'Perfil', Icon: User },
];

export default function SideNav({ active, onNavigate, onNewPost, unreadCount, rail }: Props) {
  if (rail) {
    return (
      <nav className="sidenav-rail" aria-label="Navegación principal">
        <ul className="rail-list">
          {items.map(({ key, label, Icon }) => {
            const isActive = active === key;
            return (
              <li key={key}>
                <button
                  type="button"
                  className={`rail-item ${isActive ? 'active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={label}
                  onClick={() => onNavigate(key)}
                >
                  <span className="rail-icon"><Icon size={19} aria-hidden="true" /></span>
                  <span className="rail-label">{label}</span>
                  {key === 'mensajes' && unreadCount > 0 && <span className="rail-badge-dot" aria-label={`${unreadCount} nuevos`}>{unreadCount}</span>}
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" className="rail-new-post" aria-label="Nueva publicación" onClick={onNewPost}>
              <Pencil size={19} aria-hidden="true" />
            </button>
          </li>
        </ul>
      </nav>
    );
  }

  return (
    <aside className="sidenav" aria-label="Navegación principal">
      <p className="sidenav-label">MENÚ</p>
      <nav>
        <ul className="sidenav-list">
          {items.map(({ key, label, Icon }) => {
            const isActive = active === key;
            return (
              <li key={key}>
                <button
                  type="button"
                  className={`sidenav-item ${isActive ? 'active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate(key)}
                >
                  <span className="sidenav-icon"><Icon size={20} aria-hidden="true" /></span>
                  <span className="sidenav-text">{label}</span>
                  {key === 'mensajes' && unreadCount > 0 && (
                    <span className="sidenav-badge" aria-label={`${unreadCount} nuevos`}>{unreadCount}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <button type="button" className="btn-new-post" onClick={onNewPost}>
        <Pencil size={18} aria-hidden="true" />
        <span>Nueva publicación</span>
      </button>

      <div className="sidenav-divider" role="separator"></div>

      <div className="sidenav-note-card">
        <div className="sidenav-note-icon" aria-hidden="true">
          <AudioLines size={20} />
        </div>
        <p className="sidenav-note-title">Solo texto y voz</p>
        <p className="sidenav-note-text">Publica ideas o graba una nota de voz. Aquí no se comparten fotos.</p>
      </div>
    </aside>
  );
}
