/**
 * Tipos generados desde el esquema de Supabase.
 * Para regenerarlos con tu proyecto real:
 *   npx supabase gen types typescript --project-id <PROJECT_REF> --schema public > src/types/supabase.ts
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          name: string;
          avatar: string;
          is_guest: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username: string;
          name: string;
          avatar?: string;
          is_guest?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string;
          name?: string;
          avatar?: string;
          is_guest?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      posts: {
        Row: {
          id: string;
          author_id: string;
          text: string;
          voice_path: string | null;
          voice_duration_sec: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          author_id: string;
          text?: string;
          voice_path?: string | null;
          voice_duration_sec?: number | null;
          created_at?: string;
        };
        Update: {
          text?: string;
          voice_path?: string | null;
          voice_duration_sec?: number | null;
        };
        Relationships: [
          { foreignKeyName: 'posts_author_id_fkey'; columns: ['author_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ];
      };
      replies: {
        Row: {
          id: string;
          post_id: string;
          author_id: string;
          text: string;
          voice_path: string | null;
          voice_duration_sec: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          post_id: string;
          author_id: string;
          text?: string;
          voice_path?: string | null;
          voice_duration_sec?: number | null;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [
          { foreignKeyName: 'replies_post_id_fkey'; columns: ['post_id']; referencedRelation: 'posts'; referencedColumns: ['id'] },
          { foreignKeyName: 'replies_author_id_fkey'; columns: ['author_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ];
      };
      likes: {
        Row: { post_id: string; user_id: string; created_at: string };
        Insert: { post_id: string; user_id: string; created_at?: string };
        Update: Record<string, never>;
        Relationships: [
          { foreignKeyName: 'likes_post_id_fkey'; columns: ['post_id']; referencedRelation: 'posts'; referencedColumns: ['id'] },
          { foreignKeyName: 'likes_user_id_fkey'; columns: ['user_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ];
      };
      reposts: {
        Row: { post_id: string; user_id: string; created_at: string };
        Insert: { post_id: string; user_id: string; created_at?: string };
        Update: Record<string, never>;
        Relationships: [
          { foreignKeyName: 'reposts_post_id_fkey'; columns: ['post_id']; referencedRelation: 'posts'; referencedColumns: ['id'] },
          { foreignKeyName: 'reposts_user_id_fkey'; columns: ['user_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ];
      };
      bookmarks: {
        Row: { post_id: string; user_id: string; created_at: string };
        Insert: { post_id: string; user_id: string; created_at?: string };
        Update: Record<string, never>;
        Relationships: [
          { foreignKeyName: 'bookmarks_post_id_fkey'; columns: ['post_id']; referencedRelation: 'posts'; referencedColumns: ['id'] },
          { foreignKeyName: 'bookmarks_user_id_fkey'; columns: ['user_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ];
      };
      follows: {
        Row: { follower_id: string; following_id: string; created_at: string };
        Insert: { follower_id: string; following_id: string; created_at?: string };
        Update: Record<string, never>;
        Relationships: [
          { foreignKeyName: 'follows_follower_id_fkey'; columns: ['follower_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
          { foreignKeyName: 'follows_following_id_fkey'; columns: ['following_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ];
      };
      conversations: {
        Row: { id: string; created_at: string; updated_at: string };
        Insert: { id?: string; created_at?: string; updated_at?: string };
        Update: { updated_at?: string };
        Relationships: [];
      };
      conversation_members: {
        Row: {
          conversation_id: string;
          user_id: string;
          last_read_at: string | null;
          joined_at: string;
        };
        Insert: {
          conversation_id: string;
          user_id: string;
          last_read_at?: string | null;
          joined_at?: string;
        };
        Update: { last_read_at?: string | null };
        Relationships: [
          { foreignKeyName: 'conversation_members_conversation_id_fkey'; columns: ['conversation_id']; referencedRelation: 'conversations'; referencedColumns: ['id'] },
          { foreignKeyName: 'conversation_members_user_id_fkey'; columns: ['user_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_id: string;
          text: string;
          audio_path: string | null;
          audio_duration_sec: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_id: string;
          text?: string;
          audio_path?: string | null;
          audio_duration_sec?: number | null;
          created_at?: string;
        };
        Update: { text?: string; audio_path?: string | null; audio_duration_sec?: number | null };
        Relationships: [
          { foreignKeyName: 'messages_conversation_id_fkey'; columns: ['conversation_id']; referencedRelation: 'conversations'; referencedColumns: ['id'] },
          { foreignKeyName: 'messages_sender_id_fkey'; columns: ['sender_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ];
      };
    };
    Views: {
      user_emails: {
        Row: { id: string; username: string; email: string };
        Relationships: [];
      };
    };
    Functions: {
      is_conversation_member: { Args: { p_conversation_id: string }; Returns: boolean };
      create_conversation_with: { Args: { p_other_user_id: string }; Returns: string };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
