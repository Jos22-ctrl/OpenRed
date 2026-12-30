-- OpenRed · Habilitar Realtime para messages (se ejecuta como postgres)
alter table public.messages replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
end $$;

-- Verificación: debe aparecer messages
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public';
