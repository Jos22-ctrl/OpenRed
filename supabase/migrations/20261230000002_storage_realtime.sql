-- OpenRed · Realtime
-- Nota: en proyectos Supabase hosted, storage.buckets y storage.objects pertenecen a
-- supabase_storage_admin; ni postgres ni el rol supabase_storage_admin pueden
-- modificarlos desde SQL Editor / db push. Configura los 2 buckets y las 7 políticas
-- en Dashboard -> Storage siguiendo supabase/STORAGE_POLICIES.md.

alter table public.messages replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
end $$;
