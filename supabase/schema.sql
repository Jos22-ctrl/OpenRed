-- OpenRed (Supabase) - esquema para opiniones anónimas
-- Ejecuta este SQL en el SQL Editor de tu proyecto Supabase.

create extension if not exists pgcrypto;

-- Tabla de opiniones
create table if not exists public.opinions (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(trim(text)) between 10 and 280),
  category text not null check (category in ('vida','sociedad','relaciones','trabajo','tecnologia','otro')),
  mood text not null check (mood in ('honesta','duda','desahogo','idea','gratitud')),
  support_count integer not null default 0 check (support_count >= 0),
  relate_count integer not null default 0 check (relate_count >= 0),
  care_count integer not null default 0 check (care_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists opinions_created_at_idx on public.opinions (created_at desc);
create index if not exists opinions_category_idx on public.opinions (category);

-- Seguridad (RLS)
alter table public.opinions enable row level security;

-- Lectura pública (anon)
drop policy if exists "opinions_select_public" on public.opinions;
create policy "opinions_select_public"
on public.opinions
for select
to anon, authenticated
using (true);

-- Inserción pública anónima (sin auth)
drop policy if exists "opinions_insert_public" on public.opinions;
create policy "opinions_insert_public"
on public.opinions
for insert
to anon, authenticated
with check (
  char_length(trim(text)) between 10 and 280
  and category in ('vida','sociedad','relaciones','trabajo','tecnologia','otro')
  and mood in ('honesta','duda','desahogo','idea','gratitud')
);

-- No permitimos update/delete directos desde el cliente.
-- Las reacciones se actualizan mediante una función RPC con SECURITY DEFINER.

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

-- Opcional: habilitar realtime para inserts/updates
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'opinions'
  ) then
    alter publication supabase_realtime add table public.opinions;
  end if;
end $$;
