/** Deterministic pseudo-random waveform heights (3..21) for a given id+length. */
export function makeWaveform(id: string, bars: number): number[] {
  let seed = 0;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  const out: number[] = [];
  for (let i = 0; i < bars; i++) {
    // simple LCG
    seed = (Math.imul(seed, 1664525) + 1013904223 + i) >>> 0;
    const r = (seed % 1000) / 1000;
    // bias toward middle heights with some peaks
    const h = 3 + Math.round(r * 18 * (0.6 + 0.4 * Math.sin((i / bars) * Math.PI)));
    out.push(Math.max(3, Math.min(21, h)));
  }
  // Ensure a nice shape with a few peaks
  if (out.length > 6) {
    out[Math.floor(out.length * 0.35)] = Math.max(out[Math.floor(out.length * 0.35)], 18);
    out[Math.floor(out.length * 0.65)] = Math.max(out[Math.floor(out.length * 0.65)], 16);
  }
  return out;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
