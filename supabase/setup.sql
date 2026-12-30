-- ==== 20261230000000_schema.sql ====

-- OpenRed · Esquema base (Supabase / PostgreSQL)
-- Tablas: profiles, posts, replies, likes, reposts, bookmarks,
--         follows, conversations, conversation_members, messages

create extension if not exists pgcrypto with schema extensions;

-- ============ perfiles ============
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.]{3,24}$'),
  name text not null check (char_length(name) between 1 and 50),
  avatar text not null default 'OR',
  is_guest boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_created_at_idx on public.profiles (created_at desc);

-- ============ publicaciones ============
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  text text not null default '' check (char_length(text) <= 500),
  voice_path text,
  voice_duration_sec integer check (
    voice_duration_sec is null or voice_duration_sec between 1 and 120
  ),
  created_at timestamptz not null default now()
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_author_created_idx on public.posts (author_id, created_at desc);
create index if not exists posts_voice_path_idx on public.posts (voice_path) where voice_path is not null;

-- ============ respuestas ============
create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  text text not null default '' check (char_length(text) <= 500),
  voice_path text,
  voice_duration_sec integer check (
    voice_duration_sec is null or voice_duration_sec between 1 and 120
  ),
  created_at timestamptz not null default now()
);

create index if not exists replies_post_created_idx on public.replies (post_id, created_at asc);
create index if not exists replies_author_idx on public.replies (author_id);

-- ============ me gusta / repeticiones / guardados ============
create table if not exists public.likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists likes_user_idx on public.likes (user_id);

create table if not exists public.reposts (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists reposts_user_idx on public.reposts (user_id);

create table if not exists public.bookmarks (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists bookmarks_user_created_idx on public.bookmarks (user_id, created_at desc);

-- ============ seguidores ============
create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows (following_id);

-- ============ conversaciones ============
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists conversations_updated_idx on public.conversations (updated_at desc);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members (user_id);

-- ============ mensajes ============
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  text text not null default '' check (char_length(text) <= 2000),
  audio_path text,
  audio_duration_sec integer check (
    audio_duration_sec is null or audio_duration_sec between 1 and 120
  ),
  created_at timestamptz not null default now(),
  check (char_length(text) > 0 or audio_path is not null)
);

create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at asc);
create index if not exists messages_sender_idx on public.messages (sender_id);

-- ============ funciones auxiliares ============
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text;
  v_raw_username text;
  v_username text;
  v_avatar text;
  v_is_guest boolean;
  v_parts text[];
  i integer := 0;
begin
  v_is_guest := coalesce((new.raw_user_meta_data ->> 'is_guest')::boolean, false);

  if v_is_guest then
    v_name := 'Invitado';
    v_username := 'invitado_' || substr(replace(new.id::text, '-', ''), 1, 12);
  else
    v_name := coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Usuario'
    );
    v_raw_username := lower(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
      split_part(coalesce(new.email, ''), '@', 1),
      'usuario'
    ));
    v_username := regexp_replace(v_raw_username, '[^a-z0-9_.]', '_', 'g');
    if char_length(v_username) < 3 then
      v_username := 'usuario_' || substr(replace(new.id::text, '-', ''), 1, 8);
    end if;
    v_username := substr(v_username, 1, 24);

    while exists (select 1 from public.profiles where username = v_username) loop
      i := i + 1;
      v_username := substr(v_username, 1, 18) || '_' || i;
    end loop;
  end if;

  if v_is_guest then
    v_avatar := 'IN';
  else
    v_parts := regexp_split_to_array(v_name, '\s+');
    if coalesce(array_length(v_parts, 1), 0) >= 2 then
      v_avatar := upper(left(v_parts[1], 1) || left(v_parts[2], 1));
    else
      v_avatar := upper(left(v_name, 2));
    end if;
  end if;

  insert into public.profiles (id, name, username, avatar, is_guest)
  values (new.id, v_name, v_username, v_avatar, v_is_guest)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists conversations_touch_updated_at on public.conversations;
create trigger conversations_touch_updated_at
  before update on public.conversations
  for each row execute function public.touch_updated_at();

-- Evita recursión de RLS al consultar members desde políticas de messages/conversations
create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid()
  );
$$;

-- Crea (o reutiliza) una conversación directa entre el usuario actual y otro
create or replace function public.create_conversation_with(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_conv_id uuid;
begin
  if v_me is null then
    raise exception 'Se requiere iniciar sesión';
  end if;
  if p_other_user_id is null or p_other_user_id = v_me then
    raise exception 'Destinatario inválido';
  end if;
  if not exists (select 1 from public.profiles where id = p_other_user_id) then
    raise exception 'El destinatario no existe';
  end if;

  select c.id into v_conv_id
  from public.conversations c
  join public.conversation_members a on a.conversation_id = c.id and a.user_id = v_me
  join public.conversation_members b on b.conversation_id = c.id and b.user_id = p_other_user_id
  limit 1;

  if v_conv_id is not null then
    return v_conv_id;
  end if;

  insert into public.conversations default values returning id into v_conv_id;
  insert into public.conversation_members (conversation_id, user_id)
  values (v_conv_id, v_me), (v_conv_id, p_other_user_id);

  return v_conv_id;
end;
$$;

-- Actualiza conversations.updated_at al insertar un mensaje (sin depender de política UPDATE)
create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation_on_message();

-- Vista de resolución username -> correo, accesible SOLO por service_role
-- (usada por la Edge Function resolve-username; nunca por el frontend).
create or replace view public.user_emails
with (security_barrier = true, security_invoker = false)
as
select p.id, p.username, u.email
from public.profiles p
join auth.users u on u.id = p.id;

revoke all on public.user_emails from public, anon, authenticated;
grant select on public.user_emails to service_role;

grant execute on function public.is_conversation_member (uuid) to anon, authenticated;
grant execute on function public.create_conversation_with (uuid) to authenticated;


-- ==== 20261230000001_rls.sql ====

-- OpenRed · Row Level Security (habilitado en TODAS las tablas)

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.replies enable row level security;
alter table public.likes enable row level security;
alter table public.reposts enable row level security;
alter table public.bookmarks enable row level security;
alter table public.follows enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

-- ============ perfiles ============
drop policy if exists "profiles are readable" on public.profiles;
create policy "profiles are readable"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ============ publicaciones ============
drop policy if exists "posts are readable" on public.posts;
create policy "posts are readable"
  on public.posts for select
  to anon, authenticated
  using (true);

drop policy if exists "authors insert own posts" on public.posts;
create policy "authors insert own posts"
  on public.posts for insert
  to authenticated
  with check (auth.uid() = author_id);

drop policy if exists "authors update own posts" on public.posts;
create policy "authors update own posts"
  on public.posts for update
  to authenticated
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

drop policy if exists "authors delete own posts" on public.posts;
create policy "authors delete own posts"
  on public.posts for delete
  to authenticated
  using (auth.uid() = author_id);

-- ============ respuestas ============
drop policy if exists "replies are readable" on public.replies;
create policy "replies are readable"
  on public.replies for select
  to anon, authenticated
  using (true);

drop policy if exists "authors insert own replies" on public.replies;
create policy "authors insert own replies"
  on public.replies for insert
  to authenticated
  with check (auth.uid() = author_id);

drop policy if exists "authors delete own replies" on public.replies;
create policy "authors delete own replies"
  on public.replies for delete
  to authenticated
  using (auth.uid() = author_id);

-- ============ me gusta ============
drop policy if exists "likes are readable" on public.likes;
create policy "likes are readable"
  on public.likes for select
  to anon, authenticated
  using (true);

drop policy if exists "users insert own likes" on public.likes;
create policy "users insert own likes"
  on public.likes for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "users delete own likes" on public.likes;
create policy "users delete own likes"
  on public.likes for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============ repeticiones ============
drop policy if exists "reposts are readable" on public.reposts;
create policy "reposts are readable"
  on public.reposts for select
  to anon, authenticated
  using (true);

drop policy if exists "users insert own reposts" on public.reposts;
create policy "users insert own reposts"
  on public.reposts for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "users delete own reposts" on public.reposts;
create policy "users delete own reposts"
  on public.reposts for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============ guardados (privados) ============
drop policy if exists "users read own bookmarks" on public.bookmarks;
create policy "users read own bookmarks"
  on public.bookmarks for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "users insert own bookmarks" on public.bookmarks;
create policy "users insert own bookmarks"
  on public.bookmarks for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "users delete own bookmarks" on public.bookmarks;
create policy "users delete own bookmarks"
  on public.bookmarks for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============ seguidores ============
drop policy if exists "follows are readable" on public.follows;
create policy "follows are readable"
  on public.follows for select
  to anon, authenticated
  using (true);

drop policy if exists "users follow for themselves" on public.follows;
create policy "users follow for themselves"
  on public.follows for insert
  to authenticated
  with check (auth.uid() = follower_id);

drop policy if exists "users unfollow for themselves" on public.follows;
create policy "users unfollow for themselves"
  on public.follows for delete
  to authenticated
  using (auth.uid() = follower_id);

-- ============ conversaciones ============
-- Solo lectura para miembros; la creación pasa por create_conversation_with()
drop policy if exists "members read conversations" on public.conversations;
create policy "members read conversations"
  on public.conversations for select
  to authenticated
  using (public.is_conversation_member(id));

-- ============ miembros de conversación ============
drop policy if exists "members read conversation members" on public.conversation_members;
create policy "members read conversation members"
  on public.conversation_members for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_conversation_member(conversation_id)
  );

-- ============ mensajes ============
drop policy if exists "members read messages" on public.messages;
create policy "members read messages"
  on public.messages for select
  to authenticated
  using (public.is_conversation_member(conversation_id));

drop policy if exists "members send own messages" on public.messages;
create policy "members send own messages"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id)
  );

drop policy if exists "senders delete own messages" on public.messages;
create policy "senders delete own messages"
  on public.messages for delete
  to authenticated
  using (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id)
  );


-- ==== 20261230000002_storage_realtime.sql ====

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
