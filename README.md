# OpenRed

**OpenRed** es un muro de **opiniones anónimas**.

- Para publicar necesitas una cuenta simple: **usuario + clave** (sin correo).
- Tu usuario no se muestra en los posts: las publicaciones aparecen como **Anónimo**.

Hecho en Guatemala 💙

🌐 Web: https://openred-x21.vercel.app/

## Características

- Cuenta básica (usuario + clave, sin correo)
- Publicación anónima (no se muestra el usuario)
- Muro compartido en tiempo real (Supabase)
- Reacciones: *Apoyo*, *Me pasa*, *Me importa*
- Encuestas (crear y votar)
- Filtro por categoría y orden (recientes / más apoyadas)
- Fallback local si no hay Supabase configurado

## Stack

- React + TypeScript + Vite
- Tailwind CSS
- Supabase (Auth + Postgres + Realtime + RPC)

## Configurar Supabase (backend)

1. Crea un proyecto en [Supabase](https://supabase.com).
2. En el **SQL Editor**, ejecuta:
   - `supabase/schema.sql` (opiniones + auth/reacciones)
   - `supabase/polls.sql` (encuestas)
3. En **Authentication → Providers → Email**:
   - habilita Email
   - desactiva la confirmación por correo (para que el registro con usuario+clave funcione sin email real)
4. Crea un archivo `.env` con:

```env
VITE_SUPABASE_URL=https://TU_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=TU_ANON_KEY
```

> Usa la **anon/publishable key** (pública). No uses la `service_role`.

5. Instala y corre:

```bash
npm install
npm run dev
```

## Deploy en Vercel

- Variables de entorno:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

## Notas

- El “login” usa Supabase Auth por detrás con un email interno (`usuario@openred.local`) para cumplir “solo usuario y clave”.
- Las publicaciones se guardan con `user_id` para controlar permisos, pero la UI no muestra la identidad.
- Si no configuras Supabase, la app funciona en modo local (solo en tu navegador).
