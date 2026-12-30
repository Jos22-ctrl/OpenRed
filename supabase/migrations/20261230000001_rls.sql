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
