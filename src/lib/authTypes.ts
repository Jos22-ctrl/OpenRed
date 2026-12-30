export type AvatarKey = 'AR' | 'LN' | 'MR' | 'ST' | 'G';

export interface UserProfile {
  id: string;
  name: string;
  handle: string; // username
  email?: string;
  avatar: string;
  online?: boolean;
  isGuest?: boolean;
}

export interface AuthResult {
  user: UserProfile | null;
  error?: string;
}
