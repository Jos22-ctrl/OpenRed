-- =========================
-- Encuestas (polls)
-- =========================
create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  question text not null check (char_length(trim(question)) between 5 and 160),
  options jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.polls enable row level security;

drop policy if exists "polls_select_public" on public.polls;
create policy "polls_select_public"
on public.polls
for select
to anon, authenticated
using (true);

drop policy if exists "polls_insert_auth" on public.polls;
create policy "polls_insert_auth"
on public.polls
for insert
to authenticated
with check (
  auth.uid() = user_id
  and char_length(trim(question)) between 5 and 160
  and jsonb_typeof(options) = 'array'
  and jsonb_array_length(options) between 2 and 6
);

drop policy if exists "polls_delete_own" on public.polls;
create policy "polls_delete_own"
on public.polls
for delete
to authenticated
using (auth.uid() = user_id);

create or replace function public.vote_poll(poll_id uuid, option_index integer)
returns public.polls
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_row public.polls;
  opts jsonb;
  idx int;
  opt jsonb;
  votes int;
begin
  if option_index < 0 then
    raise exception 'Invalid option index';
  end if;

  select options into opts from public.polls where id = poll_id for update;
  if opts is null then
    raise exception 'Poll not found';
  end if;
  if option_index >= jsonb_array_length(opts) then
    raise exception 'Invalid option index';
  end if;

  opt := opts -> option_index;
  votes := coalesce((opt ->> 'votes')::int, 0) + 1;
  opts := jsonb_set(opts, array[option_index::text, 'votes'], to_jsonb(votes), true);

  update public.polls
  set options = opts
  where id = poll_id
  returning * into updated_row;

  return updated_row;
end;
$$;

grant execute on function public.vote_poll(uuid, integer) to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'polls'
  ) then
    alter publication supabase_realtime add table public.polls;
  end if;
end $$;

