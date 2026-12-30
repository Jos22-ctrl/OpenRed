import { supabase } from './supabase';
import type { Conversation, Post, User, VoiceNoteData } from '../data/types';
import { getInitials } from '../data/avatar';
import type { Database } from '../types/supabase';

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type PostRow = Database['public']['Tables']['posts']['Row'];
type MessageRow = Database['public']['Tables']['messages']['Row'];

type PostWithAuthor = PostRow & {
  author: ProfileRow;
};

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  text: string;
  audio_path: string | null;
  audio_duration_sec: number | null;
  created_at: string;
  sender: User;
  audioSrc?: string;
}

export function profileToUser(p: ProfileRow): User {
  const isGuest = p.is_guest;
  const name = isGuest ? 'Invitado' : p.name;
  return {
    id: p.id,
    name,
    handle: isGuest ? 'invitado' : p.username,
    avatar: isGuest ? 'IN' : p.avatar || getInitials(p.name),
    online: true,
    isGuest,
  };
}

export function timeLabelFromIso(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Ahora';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

async function getAudioBlob(src: string): Promise<{ blob: Blob; ext: string; contentType: string }> {
  const response = await fetch(src);
  const original = await response.blob();
  const contentType = (original.type || 'audio/webm').split(';')[0];
  const ext =
    contentType.includes('ogg') ? 'ogg' :
    contentType.includes('mp4') ? 'm4a' :
    contentType.includes('wav') ? 'wav' :
    contentType.includes('mpeg') ? 'mp3' :
    contentType.includes('aac') ? 'aac' :
    'webm';
  return { blob: new Blob([original], { type: contentType }), ext, contentType };
}

function fileName(userId: string): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${userId}/${random}`;
}

/** Sube un audio a voice-notes y devuelve la ruta guardada en la tabla posts. */
export async function uploadVoiceNote(src: string, userId: string): Promise<string> {
  const { blob, ext, contentType } = await getAudioBlob(src);
  const path = `${fileName(userId)}.${ext}`;
  const { error } = await supabase.storage
    .from('voice-notes')
    .upload(path, blob, { contentType, upsert: false });
  if (error) throw new Error(`No se pudo subir la nota de voz: ${error.message}`);
  return path;
}

export function getPublicVoiceUrl(path: string): string {
  return supabase.storage.from('voice-notes').getPublicUrl(path).data.publicUrl;
}

/** Los audios privados de mensajes se entregan solo mediante URL firmada. */
export async function getSignedMessageAudioUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('message-audio')
    .createSignedUrl(path, 60);
  if (error || !data?.signedUrl) throw new Error('No se pudo abrir el audio del mensaje.');
  return data.signedUrl;
}

export function postRowToPost(row: PostWithAuthor, counts?: {
  replies: number;
  reposts: number;
  likes: number;
  liked: boolean;
  reposted: boolean;
  saved: boolean;
}): Post {
  return {
    id: row.id,
    author: profileToUser(row.author),
    timeLabel: timeLabelFromIso(row.created_at),
    text: row.text,
    voice: row.voice_path && row.voice_duration_sec
      ? {
          id: row.id,
          durationSec: row.voice_duration_sec,
          src: getPublicVoiceUrl(row.voice_path),
        }
      : undefined,
    replies: counts?.replies ?? 0,
    reposts: counts?.reposts ?? 0,
    likes: counts?.likes ?? 0,
    liked: counts?.liked ?? false,
    reposted: counts?.reposted ?? false,
    saved: counts?.saved ?? false,
  };
}

export async function fetchPosts(options?: { followingOnly?: boolean; viewerId?: string }): Promise<Post[]> {
  const viewerId = options?.viewerId;
  let query = supabase
    .from('posts')
    .select('*, author:profiles!posts_author_id_fkey(*)')
    .order('created_at', { ascending: false })
    .limit(50);

  if (options?.followingOnly && viewerId) {
    const { data: follows, error: followError } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', viewerId);
    if (followError) throw followError;
    const ids = (follows ?? []).map((f) => f.following_id);
    if (ids.length === 0) return [];
    query = query.in('author_id', ids);
  }

  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []) as PostWithAuthor[];
  if (rows.length === 0) return [];

  const postIds = rows.map((r) => r.id);
  const [likesRes, repostsRes, repliesRes, bookmarksRes] = await Promise.all([
    supabase.from('likes').select('post_id, user_id').in('post_id', postIds),
    supabase.from('reposts').select('post_id, user_id').in('post_id', postIds),
    supabase.from('replies').select('post_id').in('post_id', postIds),
    viewerId
      ? supabase.from('bookmarks').select('post_id, user_id').in('post_id', postIds).eq('user_id', viewerId)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const countBy = (arr: Array<{ post_id: string }> | null, id: string) =>
    (arr ?? []).filter((r) => r.post_id === id).length;
  const hasBy = (arr: Array<{ post_id: string; user_id: string }> | null, id: string) =>
    viewerId ? (arr ?? []).some((r) => r.post_id === id && r.user_id === viewerId) : false;

  return rows.map((row) => postRowToPost(row, {
    replies: countBy(repliesRes.data, row.id),
    reposts: countBy(repostsRes.data, row.id),
    likes: countBy(likesRes.data, row.id),
    liked: hasBy(likesRes.data, row.id),
    reposted: hasBy(repostsRes.data, row.id),
    saved: hasBy(bookmarksRes.data, row.id),
  }));
}

export async function publishPost(
  text: string,
  voice?: { durationSec: number; src?: string },
  viewerId?: string,
): Promise<Post> {
  if (!viewerId) throw new Error('Inicia sesión para publicar.');
  let voicePath: string | null = null;
  if (voice?.src && (voice.src.startsWith('blob:') || voice.src.startsWith('data:'))) {
    voicePath = await uploadVoiceNote(voice.src, viewerId);
  }

  const { data, error } = await supabase
    .from('posts')
    .insert({
      author_id: viewerId,
      text,
      voice_path: voicePath,
      voice_duration_sec: voice ? Math.max(1, Math.round(voice.durationSec)) : null,
    })
    .select('*, author:profiles!posts_author_id_fkey(*)')
    .single();

  if (error) throw error;
  return postRowToPost(data as PostWithAuthor, {
    replies: 0, reposts: 0, likes: 0, liked: false, reposted: false, saved: false,
  });
}

export async function setPostReaction(
  table: 'likes' | 'reposts' | 'bookmarks',
  postId: string,
  userId: string,
  active: boolean,
): Promise<void> {
  if (active) {
    const { error } = await supabase.from(table).insert({ post_id: postId, user_id: userId });
    // Ignora duplicados concurrentes (clave primaria compuesta)
    if (error && error.code !== '23505') throw error;
  } else {
    const { error } = await supabase
      .from(table)
      .delete()
      .eq('post_id', postId)
      .eq('user_id', userId);
    if (error) throw error;
  }
}

export async function fetchConversations(userId: string, selectedId?: string): Promise<Conversation[]> {
  const { data: myMemberships, error: memError } = await supabase
    .from('conversation_members')
    .select('conversation_id, last_read_at')
    .eq('user_id', userId);
  if (memError) throw memError;
  const convIds = (myMemberships ?? []).map((m) => m.conversation_id);
  if (convIds.length === 0) return [];

  const [othersRes, messagesRes] = await Promise.all([
    supabase
      .from('conversation_members')
      .select('conversation_id, profiles!conversation_members_user_id_fkey(*)')
      .in('conversation_id', convIds)
      .neq('user_id', userId),
    supabase
      .from('messages')
      .select('conversation_id, text, audio_path, created_at, sender_id')
      .in('conversation_id', convIds)
      .order('created_at', { ascending: false }),
  ]);
  if (othersRes.error) throw othersRes.error;
  if (messagesRes.error) throw messagesRes.error;

  const readByConv = new Map((myMemberships ?? []).map((m) => [m.conversation_id, m.last_read_at]));
  const latestByConv = new Map<string, NonNullable<typeof messagesRes.data>[number]>();
  for (const msg of messagesRes.data ?? []) {
    if (!latestByConv.has(msg.conversation_id)) latestByConv.set(msg.conversation_id, msg);
  }

  const result: Conversation[] = [];
  for (const other of othersRes.data ?? []) {
    const profile = other.profiles as unknown as ProfileRow | null;
    if (!profile) continue;
    const last = latestByConv.get(other.conversation_id);
    const lastRead = readByConv.get(other.conversation_id);
    result.push({
      id: other.conversation_id,
      user: profileToUser(profile),
      preview: last ? (last.text || (last.audio_path ? 'Nota de voz' : '')) : '',
      timeLabel: last ? timeLabelFromIso(last.created_at) : '',
      unread: Boolean(last && last.sender_id !== userId && (!lastRead || last.created_at > lastRead)),
      selected: selectedId ? selectedId === other.conversation_id : result.length === 0,
    });
  }
  return result.sort((a, b) => {
    const ta = latestByConv.get(a.id)?.created_at ?? '';
    const tb = latestByConv.get(b.id)?.created_at ?? '';
    return tb.localeCompare(ta);
  });
}

export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*, sender:profiles!messages_sender_id_fkey(*)')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  if (error) throw error;

  return Promise.all((data ?? []).map(async (row) => {
    const base: ChatMessage = {
      ...row,
      sender: profileToUser(row.sender as unknown as ProfileRow),
    };
    if (row.audio_path) {
      try { base.audioSrc = await getSignedMessageAudioUrl(row.audio_path); } catch { /* sin audio */ }
    }
    return base;
  }));
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  text: string,
  voice?: { durationSec: number; src?: string },
): Promise<ChatMessage> {
  let audioPath: string | null = null;
  if (voice?.src && (voice.src.startsWith('blob:') || voice.src.startsWith('data:'))) {
    const { blob, ext, contentType } = await getAudioBlob(voice.src);
    audioPath = `${conversationId}/${senderId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from('message-audio')
      .upload(audioPath, blob, { contentType, upsert: false });
    if (uploadError) throw new Error(`No se pudo subir el audio: ${uploadError.message}`);
  }

  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      text,
      audio_path: audioPath,
      audio_duration_sec: voice ? Math.max(1, Math.round(voice.durationSec)) : null,
    })
    .select('*, sender:profiles!messages_sender_id_fkey(*)')
    .single();
  if (error) throw error;

  const row = data as MessageRow & { sender: ProfileRow };
  return {
    ...row,
    sender: profileToUser(row.sender),
    audioSrc: audioPath ? await getSignedMessageAudioUrl(audioPath).catch(() => undefined) : undefined,
  };
}

export function subscribeToMessages(
  conversationId: string,
  onInsert: (row: MessageRow) => void,
): () => void {
  const channel = supabase
    .channel(`openred-messages-${conversationId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
      (payload) => onInsert(payload.new as MessageRow),
    )
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}

export async function createConversationWith(otherUserId: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_conversation_with', { p_other_user_id: otherUserId });
  if (error) throw error;
  return data;
}

export type { VoiceNoteData };
