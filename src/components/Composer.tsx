import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { formatDuration } from '../data/utils';
import VoiceNote from './VoiceNote';
import { getAvatarStyle, getInitials } from '../data/avatar';
import type { UserProfile } from '../lib/authTypes';

interface Props {
  onPublish: (text: string, voice?: { durationSec: number; src?: string }) => void;
  user: UserProfile;
}

type RecState = 'idle' | 'requesting' | 'recording' | 'preview' | 'denied';

const MAX_CHARS = 500;
const SHOW_COUNT_AT = 400;
const MAX_SECONDS = 120;

const Composer = forwardRef<HTMLTextAreaElement, Props>(function Composer({ onPublish, user }, ref) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  useImperativeHandle(ref, () => textareaRef.current as HTMLTextAreaElement);

  const [text, setText] = useState('');
  const [recState, setRecState] = useState<RecState>('idle');
  const [seconds, setSeconds] = useState(0);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const [permissionMsg, setPermissionMsg] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const charCount = text.length;
  const overLimit = charCount > MAX_CHARS;

  const autoGrow = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(180, Math.max(44, el.scrollHeight)) + 'px';
  };

  useEffect(() => { autoGrow(); }, [text]);

  const clearTimer = () => {
    if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null; }
  };
  const stopStream = () => {
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
  };

  const revokeVoiceUrl = () => {
    if (voiceUrl && voiceUrl.startsWith('blob:')) URL.revokeObjectURL(voiceUrl);
  };

  useEffect(() => {
    return () => {
      clearTimer();
      stopStream();
      if (voiceUrl && voiceUrl.startsWith('blob:')) URL.revokeObjectURL(voiceUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRecording = async () => {
    setPermissionMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setRecState('denied');
      setPermissionMsg('Tu navegador no soporta la grabación de audio.');
      return;
    }
    setRecState('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      let options: MediaRecorderOptions = {};
      for (const m of mimes) { if (MediaRecorder.isTypeSupported(m)) { options.mimeType = m; break; } }
      const mr = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const duration = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        revokeVoiceUrl();
        setVoiceUrl(url);
        setVoiceDuration(duration);
        setRecState('preview');
        stopStream();
        clearTimer();
      };
      mr.start(200);
      startRef.current = Date.now();
      setSeconds(0);
      setRecState('recording');
      clearTimer();
      timerRef.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - startRef.current) / 1000);
        setSeconds(s);
        if (s >= MAX_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      stopStream();
      setRecState('denied');
      setPermissionMsg('No se pudo acceder al micrófono. Revisa los permisos del navegador y permite el acceso al micrófono para grabar una nota de voz.');
    }
  };

  const stopRecording = () => {
    clearTimer();
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try { mr.stop(); } catch { stopStream(); setRecState('idle'); }
    } else {
      stopStream();
      setRecState('idle');
    }
  };

  const cancelRecording = () => {
    clearTimer();
    const mr = mediaRecorderRef.current;
    if (mr) {
      mr.ondataavailable = null;
      mr.onstop = null;
      if (mr.state !== 'inactive') { try { mr.stop(); } catch { /* ignore */ } }
    }
    chunksRef.current = [];
    stopStream();
    setSeconds(0);
    setRecState('idle');
  };

  const discardVoice = () => {
    revokeVoiceUrl();
    setVoiceUrl(null);
    setVoiceDuration(0);
    setRecState('idle');
  };

  const doPublish = () => {
    const trimmed = text.trim();
    const hasVoice = !!voiceUrl;
    if (!trimmed && !hasVoice) {
      textareaRef.current?.focus();
      return;
    }
    if (overLimit) {
      textareaRef.current?.focus();
      return;
    }
    onPublish(trimmed, hasVoice ? { durationSec: voiceDuration, src: voiceUrl || undefined } : undefined);
    // reset
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    // keep blob url? we handed it to post; don't revoke (post uses it). Just detach.
    setVoiceUrl(null);
    setVoiceDuration(0);
    setRecState('idle');
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      doPublish();
    }
  };

  const initials = user.avatar || getInitials(user.name);
  const avatarStyle = getAvatarStyle(initials);

  return (
    <section className="composer-card" aria-label="Crear publicación">
      <div className="composer-top">
        <span className="avatar" style={avatarStyle} aria-hidden="true">
          {initials}
        </span>
        <div className="composer-input-wrap">
          <textarea
            ref={textareaRef}
            className="composer-input"
            placeholder={`¿Qué tienes en mente, ${user.name.split(' ')[0]}?`}
            aria-label="Escribe una publicación"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            maxLength={MAX_CHARS + 50}
          />
        </div>
      </div>

      {recState === 'preview' && voiceUrl && (
        <div className="composer-voice-preview">
          <VoiceNote
            id="composer-preview"
            durationSec={voiceDuration}
            src={voiceUrl}
            onDelete={discardVoice}
          />
        </div>
      )}

      {(recState === 'denied') && permissionMsg && (
        <div className="permission-error" role="alert">
          <strong>No se pudo grabar</strong>
          <span>{permissionMsg}</span>
        </div>
      )}

      <div className="composer-bottom">
        <div className="composer-left-actions">
          {recState === 'idle' || recState === 'denied' ? (
            <button type="button" className="record-audio-btn" onClick={startRecording}>
              <span className="mic-icon" aria-hidden="true"><Mic size={18} /></span>
              <span>Grabar audio</span>
            </button>
          ) : recState === 'requesting' ? (
            <span className="record-audio-btn" aria-live="polite">
              <span className="mic-icon" aria-hidden="true"><Mic size={18} /></span>
              <span>Solicitando permiso…</span>
            </span>
          ) : recState === 'recording' ? (
            <div className="recording-row" aria-live="polite">
              <span className="rec-dot" aria-hidden="true"></span>
              <span className="rec-time">{formatDuration(seconds)}</span>
              <div className="rec-live-wave" aria-hidden="true">
                {Array.from({ length: 18 }).map((_, i) => (
                  <span key={i} className="rec-live-bar" style={{ height: `${6 + ((i * 7) % 14)}px`, animationDelay: `${(i % 6) * 0.08}s` }} />
                ))}
              </div>
              <div className="rec-actions">
                <button type="button" className="btn-ghost danger" onClick={cancelRecording}>Cancelar</button>
                <button type="button" className="btn-soft" onClick={stopRecording}>
                  <Square size={14} aria-hidden="true" style={{ marginRight: 6, verticalAlign: '-2px' }} />
                  Detener
                </button>
              </div>
            </div>
          ) : null}

          {charCount >= SHOW_COUNT_AT && (
            <span className={`char-count ${overLimit ? 'over' : charCount >= 480 ? 'warn' : ''}`} aria-live="polite">
              {charCount}/{MAX_CHARS}
            </span>
          )}
        </div>

        {recState !== 'recording' && (
          <button type="button" className="btn-publish" onClick={doPublish} aria-label="Publicar">
            Publicar
          </button>
        )}
      </div>
    </section>
  );
});

export default Composer;
