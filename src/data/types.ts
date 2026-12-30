export type ThemeMode = 'light' | 'dark' | 'system';

export type AvatarKey = 'AR' | 'LN' | 'MR' | 'ST';

export interface User {
  id: string;
  name: string;
  handle: string;
  avatar: AvatarKey;
  online?: boolean;
}

export interface VoiceNoteData {
  id: string;
  durationSec: number;
  /** data URL or blob URL; may be generated for samples */
  src?: string;
}

export interface Post {
  id: string;
  author: User;
  timeLabel: string;
  text: string;
  voice?: VoiceNoteData;
  replies: number;
  reposts: number;
  likes: number;
  liked: boolean;
  reposted: boolean;
  saved: boolean;
}

export interface Conversation {
  id: string;
  user: User;
  preview: string;
  timeLabel: string;
  unread: boolean;
  selected?: boolean;
}

export interface Trend {
  id: string;
  category: string;
  tag: string;
  postsLabel: string;
}

export type FeedTab = 'para-ti' | 'siguiendo';
