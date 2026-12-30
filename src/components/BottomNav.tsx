import { Home, Compass, MessageSquare, Phone, User } from 'lucide-react';
import type { NavKey } from '../data/appContext';

interface Props {
  active: NavKey;
  onNavigate: (k: NavKey) => void;
  unreadCount: number;
}

const items: { key: NavKey; label: string; Icon: typeof Home }[] = [
  { key: 'inicio', label: 'Inicio', Icon: Home },
  { key: 'explorar', label: 'Explorar', Icon: Compass },
  { key: 'mensajes', label: 'Mensajes', Icon: MessageSquare },
  { key: 'llamadas', label: 'Llamadas', Icon: Phone },
  { key: 'perfil', label: 'Perfil', Icon: User },
];

export default function BottomNav({ active, onNavigate, unreadCount }: Props) {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      <ul className="bottom-nav-list">
        {items.map(({ key, label, Icon }) => {
          const isActive = active === key;
          return (
            <li key={key} className="bottom-nav-li">
              <button
                type="button"
                className={`bottom-nav-item ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                aria-label={label}
                onClick={() => onNavigate(key)}
              >
                <span className="bottom-nav-icon-wrap">
                  <Icon size={22} aria-hidden="true" />
                  {key === 'mensajes' && unreadCount > 0 && <span className="bottom-nav-dot" aria-hidden="true"></span>}
                </span>
                <span className="bottom-nav-label">{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
