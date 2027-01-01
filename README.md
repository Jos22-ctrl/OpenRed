# OpenRed

**OpenRed** es una web para compartir opiniones de forma **anónima**.  
Sin cuentas, sin perfiles públicos, sin juicios: solo voces honestas.

Hecho en Guatemala 💙

## Características

- Publicar opiniones de forma anónima (sin registro)
- Muro compartido en tiempo real (Supabase)
- Reacciones: *Apoyo*, *Me pasa*, *Me importa*
- Filtro por categoría y orden (recientes / más apoyadas)
- Fallback local si no hay Supabase configurado
- Diseño responsive

## Stack

- React + TypeScript + Vite
- Tailwind CSS
- Supabase (Postgres + Realtime + RPC)

## Configurar Supabase (backend)

1. Crea un proyecto en [Supabase](https://supabase.com).
2. En el **SQL Editor**, ejecuta el contenido de `supabase/schema.sql`.
3. Crea un archivo `.env` (o configura variables en Vercel) con:

```env
VITE_SUPABASE_URL=https://TU_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=TU_ANON_KEY
```

> Usa la **anon/publishable key** (pública). No uses la `service_role`.

4. Instala y corre:

```bash
npm install
npm run dev
```

## Deploy en Vercel

- Framework: Vite
- Build command: `npm run build`
- Output: `dist`
- Variables de entorno:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`

## Notas de seguridad / anonimato

- No se pide nombre, correo ni login.
- La tabla `opinions` permite `select` e `insert` públicos (anon) mediante RLS.
- Las reacciones se actualizan por una función RPC (`react_to_opinion`) para no abrir `update` directo a la tabla.
- El "anonimato" es a nivel de producto (sin identidad). Como cualquier app web, el hosting/proveedor puede ver metadatos técnicos (ej. IP) en logs.
