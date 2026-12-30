# OpenRed · Buckets y políticas de Storage (Dashboard)

En proyectos Supabase **hosted**, `storage.buckets` y `storage.objects` pertenecen a `supabase_storage_admin`.
Ejecutar `INSERT`/`CREATE POLICY` desde SQL Editor o `supabase db push` falla con `42501: must be owner of table objects`.
Por eso los buckets y sus políticas se configuran en **Dashboard → Storage** (la UI los aplica con el rol correcto).
RLS en `storage.objects` ya viene habilitado por Supabase: no hay que tocarlo.

## 1) Buckets

https://supabase.com/dashboard/project/nftcidlbqwfamouizixh/storage/buckets

**New bucket → `voice-notes`**
- Public: **ON**
- File size limit: `5 MB` (`5242880` bytes)
- Allowed MIME types:
  ```
  audio/webm, audio/webm;codecs=opus, audio/ogg, audio/ogg;codecs=opus, audio/mpeg, audio/mp4, audio/wav, audio/x-wav, audio/aac, audio/flac
  ```

**New bucket → `message-audio`**
- Public: **OFF** (privado; se lee con URL firmada)
- File size limit: `5 MB` (`5242880` bytes)
- Allowed MIME types: mismos que arriba.

## 2) Políticas

https://supabase.com/dashboard/project/nftcidlbqwfamouizixh/storage/policies

Para cada una: **New policy → Create a policy from scratch**, nombre exacto, operación, roles y expresión (en UPDATE pégala tanto en `USING` como en `WITH CHECK`).

### Bucket `voice-notes` (tabla `storage.objects`)

| Nombre | Operación | Roles | `USING` / `WITH CHECK` |
|---|---|---|---|
| `voice notes are readable` | SELECT | `anon`, `authenticated` | `bucket_id = 'voice-notes'` |
| `users upload own voice notes` | INSERT | `authenticated` | `bucket_id = 'voice-notes' and (storage.foldername(name))[1] = auth.uid()::text` |
| `users update own voice notes` | UPDATE | `authenticated` | `bucket_id = 'voice-notes' and (storage.foldername(name))[1] = auth.uid()::text` |
| `users delete own voice notes` | DELETE | `authenticated` | `bucket_id = 'voice-notes' and (storage.foldername(name))[1] = auth.uid()::text` |

### Bucket `message-audio` (tabla `storage.objects`)

| Nombre | Operación | Roles | `USING` / `WITH CHECK` |
|---|---|---|---|
| `members read message audio` | SELECT | `authenticated` | `bucket_id = 'message-audio' and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$' and public.is_conversation_member(((storage.foldername(name))[1])::uuid)` |
| `members upload own message audio` | INSERT | `authenticated` | `bucket_id = 'message-audio' and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$' and public.is_conversation_member(((storage.foldername(name))[1])::uuid) and (storage.foldername(name))[2] = auth.uid()::text` |
| `senders delete own message audio` | DELETE | `authenticated` | `bucket_id = 'message-audio' and (storage.foldername(name))[2] = auth.uid()::text` |

Rutas usadas por la app:
- `voice-notes`: `<user_id>/<uuid>.<ext>` → carpeta 1 = dueño.
- `message-audio`: `<conversation_id>/<sender_id>/<archivo>.<ext>` → carpeta 1 = conversación, carpeta 2 = remitente.

## Verificación

Dashboard → Storage → Buckets debe mostrar `voice-notes` (Público) y `message-audio` (Privado).
Desde la app: grabar y publicar una nota de voz; el audio debe cargarse en `voice-notes/<tu-uid>/...` y reproducirse tras recargar.
