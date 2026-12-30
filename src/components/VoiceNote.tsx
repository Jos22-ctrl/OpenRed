import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, Trash2 } from 'lucide-react';
import { formatDuration, makeWaveform, clamp } from '../data/utils';

interface Props {
  id: string;
  durationSec: number;
  src?: string;
  onDelete?: () => void;
  compact?: boolean;
}

/**
 * VoiceNote player. If no src is provided, we generate a silent audio buffer
 * (so the UI is fully functional: play/pause/progress/seek) of the given duration.
 */
export default function VoiceNote({ id, durationSec, src, onDelete, compact }: Props) {
  const bars = compact ? 28 : 42;
  const waveform = useMemo(() => makeWaveform(id, bars), [id, bars]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [current, setCurrent] = useState(0);
  const [resolvedSrc, setResolvedSrc] = useState<string | undefined>(src);
  const [localUrl, setLocalUrl] = useState<string | null>(null);

  // Create a silent audio data URL for samples without a real recording.
  useEffect(() => {
    if (src) { setResolvedSrc(src); return; }
    let cancelled = false;
    (async () => {
      try {
        const url = await makeSilentWavDataUrl(durationSec);
        if (!cancelled) { setLocalUrl(url); setResolvedSrc(url); }
      } catch {
        // fallback: no src (player will just be decorative)
      }
    })();
    return () => { cancelled = true; };
  }, [src, durationSec]);

  useEffect(() => {
    return () => {
      if (localUrl && localUrl.startsWith('blob:')) URL.revokeObjectURL(localUrl);
    };
  }, [localUrl]);

  // Pause other audios when this one plays
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail !== id && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    };
    window.addEventListener('openred-audio-play', handler as EventListener);
    return () => window.removeEventListener('openred-audio-play', handler as EventListener);
  }, [id]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => {
      const d = a.duration || durationSec || 1;
      setCurrent(a.currentTime);
      setProgress(clamp(a.currentTime / d, 0, 1));
    };
    const onPlay = () => { setIsPlaying(true); window.dispatchEvent(new CustomEvent('openred-audio-play', { detail: id })); };
    const onPause = () => setIsPlaying(false);
    const onEnd = () => { setIsPlaying(false); setProgress(0); setCurrent(0); a.currentTime = 0; };
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('ended', onEnd);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('ended', onEnd);
    };
  }, [id, durationSec, resolvedSrc]);

  const toggle = async () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      try { await a.play(); } catch { /* ignore */ }
    } else {
      a.pause();
    }
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = audioRef.current;
    if (!a) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const d = a.duration || durationSec || 0;
    a.currentTime = ratio * d;
    setProgress(ratio);
    setCurrent(a.currentTime);
  };

  const seekByKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const a = audioRef.current;
    if (!a) return;
    const d = a.duration || durationSec || 0;
    if (e.key === 'ArrowRight') { e.preventDefault(); a.currentTime = clamp(a.currentTime + 2, 0, d); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); a.currentTime = clamp(a.currentTime - 2, 0, d); }
    if (e.key === 'Home') { e.preventDefault(); a.currentTime = 0; }
    if (e.key === 'End') { e.preventDefault(); a.currentTime = d; }
  };

  const shown = isPlaying || current > 0 ? Math.max(0, Math.ceil((audioRef.current?.duration || durationSec) - current)) : durationSec;
  const playedBars = Math.floor(progress * waveform.length);

  return (
    <div className="voice-note">
      <button type="button" className="voice-play-btn" onClick={toggle} aria-label={isPlaying ? 'Pausar nota de voz' : 'Reproducir nota de voz'}>
        {isPlaying ? <Pause size={14} fill="currentColor" aria-hidden="true" /> : <Play size={14} fill="currentColor" aria-hidden="true" style={{ marginLeft: 1 }} />}
      </button>

      <div
        className="voice-wave"
        role="slider"
        tabIndex={0}
        aria-label="Posición de la nota de voz"
        aria-valuemin={0}
        aria-valuemax={Math.floor(audioRef.current?.duration || durationSec)}
        aria-valuenow={Math.floor(current)}
        aria-valuetext={`${formatDuration(current)} de ${formatDuration(audioRef.current?.duration || durationSec)}`}
        onClick={seek}
        onKeyDown={seekByKey}
      >
        {waveform.map((h, i) => (
          <span
            key={i}
            className={`voice-bar ${i < playedBars ? 'played' : ''}`}
            style={{ height: `${h}px` }}
            aria-hidden="true"
          />
        ))}
      </div>

      <span className="voice-duration" aria-hidden="true">{formatDuration(shown)}</span>

      {onDelete && (
        <button type="button" className="voice-delete-btn" onClick={onDelete} aria-label="Borrar nota de voz">
          <Trash2 size={15} aria-hidden="true" />
        </button>
      )}

      <audio ref={audioRef} src={resolvedSrc} preload="metadata" />
    </div>
  );
}

async function makeSilentWavDataUrl(durationSec: number): Promise<string> {
  // Generate a tiny silent WAV (PCM 8kHz mono 16-bit) as a data URL.
  const sampleRate = 8000;
  const numSamples = Math.max(1, Math.floor(durationSec * sampleRate));
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, str: string) => { for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i)); };
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);
  // samples are already zero (silence)

  // Convert to base64 in chunks
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return 'data:audio/wav;base64,' + btoa(binary);
}
