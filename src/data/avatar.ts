export const avatarPalette: Record<string, { bg: string; fg: string }> = {
  AR: { bg: 'var(--av-ar-bg)', fg: 'var(--av-ar-fg)' },
  LN: { bg: 'var(--av-ln-bg)', fg: 'var(--av-ln-fg)' },
  MR: { bg: 'var(--av-mr-bg)', fg: 'var(--av-mr-fg)' },
  ST: { bg: 'var(--av-st-bg)', fg: 'var(--av-st-fg)' },
};

export function getAvatarStyle(avatar: string): { background: string; color: string } {
  const p = avatarPalette[avatar];
  if (p) return { background: p.bg, color: p.fg };
  // Deterministic fallback based on string
  const hues = [
    { bg: '#2A3F66', fg: '#D7E6FF' },
    { bg: '#3E2F5E', fg: '#E6DDFF' },
    { bg: '#26463D', fg: '#CFF3E3' },
    { bg: '#5A3A2A', fg: '#FFE2CC' },
    { bg: '#5A2E44', fg: '#FFDCEC' },
  ];
  let hash = 0;
  for (let i = 0; i < avatar.length; i++) hash = (hash * 31 + avatar.charCodeAt(i)) >>> 0;
  const pick = hues[hash % hues.length];
  return { background: pick.bg, color: pick.fg };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
