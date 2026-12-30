-- OpenRed · Storage (notas de voz públicas + audio privado de mensajes) y Realtime

-- En proyectos Supabase nuevos, storage.buckets y storage.objects pertenecen a
-- supabase_storage_admin; el rol postgres no puede modificarlos directamente.
-- RLS en storage.objects ya viene habilitado por Supabase.
set role supabase_storage_admin;

-- ============ buckets ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'voice-notes',
    'voice-notes',
    true,
    5242880, -- 5 MB
    array[
      'audio/webm', 'audio/webm;codecs=opus',
      'audio/ogg', 'audio/ogg;codecs=opus',
      'audio/mpeg', 'audio/mp4', 'audio/wav',
      'audio/x-wav', 'audio/aac', 'audio/flac'
    ]
  ),
  (
    'message-audio',
    'message-audio',
    false,
    5242880, -- 5 MB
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

-- voice-notes: cualquier persona puede escuchar; solo el dueño sube/borra en su carpeta <uid>/...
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

-- message-audio: bucket privado. Ruta: <conversation_id>/<sender_id>/<archivo>
-- Solo miembros de la conversación pueden leer (mediante URL firmada).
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

reset role;

-- ============ realtime ============
alter table public.messages replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
