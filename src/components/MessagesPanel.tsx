import { Phone, Video, Send } from 'lucide-react';
import type { Conversation } from '../data/types';
import { getAvatarStyle, getInitials } from '../data/avatar';

interface Props {
  conversations: Conversation[];
  selectedName?: string;
}

export default function MessagesPanel({ conversations, selectedName }: Props) {
  const unread = conversations.filter((c) => c.unread).length;
  const selected = conversations.find((c) => c.selected) || conversations[0];

  return (
    <section className="panel-card messages-panel" aria-label="Mensajes">
      <div className="messages-header">
        <div className="messages-title-row">
          <h2 className="panel-title">Mensajes</h2>
          {unread > 0 && <span className="new-pill">{unread} nuevos</span>}
        </div>
      </div>

      {conversations.length === 0 ? (
        <div className="conv-empty">
          <p className="conv-empty-title">Aún no hay mensajes</p>
          <p className="conv-empty-text">Cuando tengas conversaciones, aparecerán aquí.</p>
        </div>
      ) : (
        <ul className="conv-list">
          {conversations.map((c) => {
            const isSelected = !!c.selected;
            const initials = c.user.avatar || getInitials(c.user.name);
            const avatarStyle = getAvatarStyle(initials);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className={`conv-item ${isSelected ? 'selected' : ''}`}
                  aria-label={`Abrir conversación con ${c.user.name}`}
                  aria-current={isSelected ? 'true' : undefined}
                >
                  <span className="avatar avatar-sm" style={avatarStyle} aria-hidden="true">
                    {initials}
                  </span>
                  <span className="conv-body">
                    <span className="conv-top">
                      <span className="conv-name">{c.user.name}</span>
                      <span className="conv-time">{c.timeLabel}</span>
                    </span>
                    <span className="conv-preview-row">
                      <span className="conv-preview">{c.preview}</span>
                      {c.unread && <span className="unread-dot" aria-label="Sin leer"></span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="conv-compose">
        <p className="conv-status">
          <span className="status-dot" aria-hidden="true"></span>
          <span>{selectedName || (selected ? selected.user.name.split(' ')[0] : 'Comunidad')} en línea</span>
        </p>
        <div className="conv-actions">
          <button type="button" className="btn-action-soft">
            <Phone size={15} aria-hidden="true" />
            <span>Llamar</span>
          </button>
          <button type="button" className="btn-action-soft">
            <Video size={15} aria-hidden="true" />
            <span>Videollamada</span>
          </button>
        </div>
        <div className="conv-input-row">
          <input
            type="text"
            className="conv-input"
            placeholder="Escribe un mensaje..."
            aria-label="Escribe un mensaje"
          />
          <button type="button" className="send-btn" aria-label="Enviar mensaje">
            <Send size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
