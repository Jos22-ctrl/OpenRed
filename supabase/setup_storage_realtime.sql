-- OpenRed · Aplicar SOLO Storage + Realtime (si ya ejecutaste schema + RLS)
-- Ejecuta en Supabase SQL Editor. Cada sentencia es independiente para ver
-- exactamente cuál falla, si alguna falla.

-- 1) Buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'voice-notes',
  'voice-notes',
  true,
  5242880,
  array[
    'audio/webm', 'audio/webm;codecs=opus',
    'audio/ogg', 'audio/ogg;codecs=opus',
    'audio/mpeg', 'audio/mp4', 'audio/wav',
    'audio/x-wav', 'audio/aac', 'audio/flac'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'message-audio',
  'message-audio',
  false,
  5242880,
  array[
    'audio/webm', 'audio/webm;codecs=opus',
    'audio/ogg', 'audio/ogg;codecs=opus',
    'audio/mpeg', 'audio/mp4', 'audio/wav',
    'audio/x-wav', 'audio/aac', 'audio/flac'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2) Políticas de storage.objects
alter table storage.objects enable row level security;

drop policy if exists "voice notes are readable" on storage.objects;
create policy "voice notes are readable"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'voice-notes');

drop policy if exists "users upload own voice notes" on storage.objects;
create policy "users upload own voice notes"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'voice-notes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "users update own voice notes" on storage.objects;
create policy "users update own voice notes"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'voice-notes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "users delete own voice notes" on storage.objects;
create policy "users delete own voice notes"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'voice-notes'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "members read message audio" on storage.objects;
create policy "members read message audio"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'message-audio'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.is_conversation_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "members upload own message audio" on storage.objects;
create policy "members upload own message audio"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'message-audio'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    and public.is_conversation_member(((storage.foldername(name))[1])::uuid)
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "senders delete own message audio" on storage.objects;
create policy "senders delete own message audio"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'message-audio'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

-- 3) Realtime para messages
alter table public.messages replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
end $$;

-- 4) Verificación (debe devolver 2 buckets y messages en la publicación)
select id, public, file_size_limit from storage.buckets
where id in ('voice-notes', 'message-audio');

select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public';
