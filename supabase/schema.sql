-- OpenRed (Supabase)
-- Ejecuta este SQL en el SQL Editor de tu proyecto Supabase.

create extension if not exists pgcrypto;

-- Tabla de opiniones
create table if not exists public.opinions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  text text not null check (char_length(trim(text)) between 10 and 280),
  category text not null check (category in ('vida','sociedad','relaciones','trabajo','tecnologia','otro')),
  mood text not null check (mood in ('honesta','duda','desahogo','idea','gratitud')),
  support_count integer not null default 0 check (support_count >= 0),
  relate_count integer not null default 0 check (relate_count >= 0),
  care_count integer not null default 0 check (care_count >= 0),
  created_at timestamptz not null default now()
);

-- Si ya existía la tabla sin user_id, esto la actualiza:
alter table public.opinions add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists opinions_created_at_idx on public.opinions (created_at desc);
create index if not exists opinions_category_idx on public.opinions (category);
create index if not exists opinions_user_id_idx on public.opinions (user_id);

-- Seguridad (RLS)
alter table public.opinions enable row level security;

-- Lectura pública
drop policy if exists "opinions_select_public" on public.opinions;
create policy "opinions_select_public"
on public.opinions
for select
to anon, authenticated
using (true);

-- Insertar: solo usuarios autenticados
drop policy if exists "opinions_insert_public" on public.opinions;
drop policy if exists "opinions_insert_auth" on public.opinions;
create policy "opinions_insert_auth"
on public.opinions
for insert
to authenticated
with check (
  auth.uid() = user_id
  and char_length(trim(text)) between 10 and 280
  and category in ('vida','sociedad','relaciones','trabajo','tecnologia','otro')
  and mood in ('honesta','duda','desahogo','idea','gratitud')
);

-- (Opcional) permitir borrar solo tus propias opiniones
drop policy if exists "opinions_delete_own" on public.opinions;
create policy "opinions_delete_own"
on public.opinions
for delete
to authenticated
using (auth.uid() = user_id);

-- Reacciones via RPC (SECURITY DEFINER) para no abrir update directo.
create or replace function public.react_to_opinion(
  opinion_id uuid,
  new_reaction text,
  old_reaction text default null
)
returns public.opinions
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_row public.opinions;
begin
  if new_reaction is not null and new_reaction not in ('support','relate','care') then
    raise exception 'Invalid reaction';
  end if;
  if old_reaction is not null and old_reaction not in ('support','relate','care') then
    raise exception 'Invalid reaction';
  end if;

  update public.opinions
  set
    support_count = greatest(0, support_count
      + case when new_reaction = 'support' then 1 else 0 end
      - case when old_reaction = 'support' then 1 else 0 end),
    relate_count = greatest(0, relate_count
      + case when new_reaction = 'relate' then 1 else 0 end
      - case when old_reaction = 'relate' then 1 else 0 end),
    care_count = greatest(0, care_count
      + case when new_reaction = 'care' then 1 else 0 end
      - case when old_reaction = 'care' then 1 else 0 end)
  where id = opinion_id
  returning * into updated_row;

  if updated_row.id is null then
    raise exception 'Opinion not found';
  end if;

  return updated_row;
end;
$$;

grant execute on function public.react_to_opinion(uuid, text, text) to anon, authenticated;

-- Realtime
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'opinions'
  ) then
    alter publication supabase_realtime add table public.opinions;
  end if;
end $$;
