import { MoreHorizontal, MessageSquare, Repeat2, Heart, Bookmark } from 'lucide-react';
import type { Post } from '../data/types';
import { getAvatarStyle, getInitials } from '../data/avatar';
import VoiceNote from './VoiceNote';

interface Props {
  post: Post;
  onLike: () => void;
  onRepost: () => void;
  onSave: () => void;
  onReply: () => void;
}

export default function PostCard({ post, onLike, onRepost, onSave, onReply }: Props) {
  const a = post.author;
  const initials = a.avatar || getInitials(a.name);
  const avatarStyle = getAvatarStyle(initials);
  return (
    <article className="post-card">
      <div className="post-top">
        <div className="post-avatar-col">
          <span className="avatar" style={avatarStyle} aria-hidden="true">
            {initials}
          </span>
        </div>
        <div className="post-main">
          <div className="post-header">
            <div className="post-meta">
              <span className="post-author">{a.name}</span>
              <span className="post-handle">@{a.handle}</span>
              <span className="post-dot" aria-hidden="true">·</span>
              <span className="post-time"><span className="sr-only">Publicado hace </span>{post.timeLabel}</span>
            </div>
            <button type="button" className="post-more-btn" aria-label={`Más opciones para la publicación de ${a.name}`}>
              <MoreHorizontal size={18} aria-hidden="true" />
            </button>
          </div>

          <p className="post-text">{post.text}</p>

          {post.voice && (
            <div className="post-voice-wrap">
              <VoiceNote id={post.voice.id} durationSec={post.voice.durationSec} src={post.voice.src} />
            </div>
          )}

          <div className="post-actions" aria-label="Acciones de la publicación">
            <button type="button" className="post-action" onClick={onReply} aria-label={`Responder, ${post.replies} respuestas`}>
              <span className="action-icon" aria-hidden="true"><MessageSquare size={18} /></span>
              <span className="action-count">{post.replies}</span>
            </button>

            <button
              type="button"
              className={`post-action ${post.reposted ? 'reposted' : ''}`}
              onClick={onRepost}
              aria-pressed={post.reposted}
              aria-label={`Repetir, ${post.reposts} repeticiones`}
            >
              <span className="action-icon" aria-hidden="true"><Repeat2 size={18} /></span>
              <span className="action-count">{post.reposts}</span>
            </button>

            <button
              type="button"
              className={`post-action ${post.liked ? 'liked' : ''}`}
              onClick={onLike}
              aria-pressed={post.liked}
              aria-label={`Me gusta, ${post.likes}`}
            >
              <span className="action-icon" aria-hidden="true">
                <Heart size={18} fill={post.liked ? 'currentColor' : 'none'} />
              </span>
              <span className="action-count">{post.likes}</span>
            </button>

            <button
              type="button"
              className={`post-action ${post.saved ? 'saved' : ''}`}
              onClick={onSave}
              aria-pressed={post.saved}
              aria-label={post.saved ? 'Quitar de guardados' : 'Guardar'}
            >
              <span className="action-icon" aria-hidden="true">
                <Bookmark size={18} fill={post.saved ? 'currentColor' : 'none'} />
              </span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
