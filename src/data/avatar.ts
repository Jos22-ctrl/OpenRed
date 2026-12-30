import type { AvatarKey } from '../data/types';

export const avatarClass: Record<AvatarKey, string> = {
  AR: 'av-ar',
  LN: 'av-ln',
  MR: 'av-mr',
  ST: 'av-st',
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
