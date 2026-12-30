# OpenRed 💙

OpenRed Hecho En Guatemala.

Red social de solo texto y voz: menos ruido, más conversación.

## Stack

- React + TypeScript + Vite + Tailwind CSS
- lucide-react
- Supabase (Auth, PostgreSQL + RLS, Storage, Realtime, Edge Functions)
- Vercel (SPA estática + rewrite a `index.html`)

## Desarrollo local

```bash
npm install
cp .env.example .env   # en Windows: copy .env.example .env
# completa VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en .env
npm run dev
```

Abre http://localhost:5173.

Un único cliente de Supabase en `src/lib/supabase.ts` (usa solo `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`). **Nunca** pongas `service_role`, `service_role key` ni secret keys en el frontend ni en variables `VITE_*`. Al arrancar se hace un ping único a Supabase y el resultado se muestra en consola y en el indicador de estado de la pantalla de acceso y del menú de cuenta.

## Configurar Supabase (paso a paso)

1. Crea un proyecto en [supabase.com](https://supabase.com) y obtén **Project Settings → API**:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `Publishable key` (o `anon key`) → `VITE_SUPABASE_PUBLISHABLE_KEY`
2. **SQL Editor → New query**: ejecuta en orden las tres migraciones de `supabase/migrations/`:
   - `20261230000000_schema.sql` (tablas, índices, unicidad, triggers, vista `user_emails`, RPC)
   - `20261230000001_rls.sql` (RLS habilitado en todas las tablas + políticas)
   - `20261230000002_storage_realtime.sql` (buckets, políticas de Storage, Realtime)
   La tercera migración usa `set role supabase_storage_admin;` porque en proyectos Supabase nuevos `postgres` no es dueño de `storage.objects`. También puedes aplicarlas con CLI: `supabase db push` (tras `supabase login` y `supabase link --project-ref <PROJECT_REF>`). Si solo falta Storage o Realtime en un proyecto ya creado, ejecuta `supabase/setup_storage_policies_admin.sql` y `supabase/setup_realtime.sql` por separado.
3. **Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:5173` (y después la URL de Vercel `https://<tu-proyecto>.vercel.app`)
   - **Redirect URLs:** agrega `http://localhost:5173/**` y `https://<tu-proyecto>.vercel.app/**`
   - **Providers → Email:** activado (email + contraseña). Si quieres entrar inmediatamente tras registrarte sin confirmar correo, desactiva *Confirm email*; si lo dejas activado, confirma el enlace del correo antes de iniciar sesión.
   - **Providers → Anonymous:** activa *Allow anonymous sign-ins* para que «Entrar como invitado» tenga sesión real y pueda publicar y persistir. Si no se activa o falla, la app usa invitado local (`localStorage['openred-guest']`) igual que antes.
4. **Edge Function para login por «Correo o usuario»** (resuelve `usuario → correo` en el servidor sin exponer correos ajenos):
   ```bash
   npm install -g supabase   # si aún no la tienes
   supabase login
   supabase link --project-ref <PROJECT_REF>
   supabase functions deploy resolve-username
   ```
   La función usa `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y `SUPABASE_ANON_KEY` provistos automáticamente por Supabase y valida la contraseña con Auth estándar. El cliente solo recibe el `access_token`/`refresh_token` de su propia sesión.
5. **Realtime:** el SQL agrega `public.messages` a `supabase_realtime` con `replica identity full`; verifica en **Database → Replication** que `messages` esté habilitado.
6. **Storage:**
   - `voice-notes` (público): notas de voz de publicaciones, máximo 5 MB, solo audio, ruta `<uid>/<archivo>`.
   - `message-audio` (privado): audio de mensajes, máximo 5 MB, solo audio, ruta `<conversation_id>/<uid>/<archivo>`, lectura mediante URL firmada y restringida a miembros de la conversación.
7. **Tipos TypeScript:** `src/types/supabase.ts` se generó a partir del SQL. Para regenerarlos contra tu proyecto real:
   ```bash
   npx supabase gen types typescript --project-id <PROJECT_REF> --schema public > src/types/supabase.ts
   ```

## Desplegar en Vercel

`vercel.json` ya incluye: framework `vite`, `buildCommand: npm run build`, `outputDirectory: dist` y rewrite `/(.*)` → `/index.html`.

**Desde la web de Vercel:**
1. *Add New → Project → Import* el repositorio `Jos22-ctrl/OpenRed` (o sube esta carpeta).
2. En *Environment Variables* agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (Production y Preview).
3. *Deploy*. Después copia la URL resultante a **Supabase → Authentication → URL Configuration** (Site URL y Redirect URLs).
4. En **Settings → Environment Variables** de Vercel, confirma que no hay ninguna clave `service_role`.

**Desde CLI (opcional):**
```bash
npm i -g vercel
vercel login
vercel --prod
```

No hay servidor Express ni procesos siempre encendidos ni WebSockets propios que migrar: la app es una SPA y el tiempo real de mensajes usa Supabase Realtime. El servidor estático anterior (`OpenRed/server.js`) y el proyecto Appwrite **se dejan encendidos y sin borrar** hasta verificar la nueva versión.

## Checklist de pruebas

1. Registro con nombre, usuario, correo y contraseña → entra y aparece el perfil.
2. Cierre de sesión e inicio de sesión con **correo** y con **usuario** (requiere la Edge Function desplegada), además de *Entrar como invitado*.
3. Publicar texto y publicar texto + nota de voz (grabar ≤ 120 s) → recargar la página → la publicación y el audio siguen ahí.
4. Recargar una ruta interna (p. ej. `/inicio`) en Vercel → devuelve `index.html` sin 404.
5. Con **dos cuentas** (A y B) comprobar que A no puede leer los mensajes ni audios privados de B: RLS de `conversations`, `conversation_members`, `messages` y `message-audio` lo bloquea; solo los miembros de una conversación ven sus mensajes.

## Notas sobre la migración

- Diseño, textos, tamaños y temas (Claro/Oscuro/Sistema) se conservan; el único texto cambiado es el indicador de conexión, que ahora dice «Supabase conectado» en lugar de «Appwrite conectado».
- «Llamar», «Videollamada», «Enviar mensaje», «Responder», pestaña «Siguiendo», búsqueda y tendencias permanecen como estaban en la interfaz; las tablas/RLS/buckets correspondientes quedan listos en Supabase sin añadir pantallas nuevas.
