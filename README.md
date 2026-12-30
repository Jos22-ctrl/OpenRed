# OpenRed 💙

OpenRed Hecho En Guatemala.

Red social de solo texto y voz: menos ruido, más conversación.

## Stack

- React + TypeScript + Vite
- Tailwind CSS
- lucide-react
- Appwrite (autenticación)

## Desarrollo

```bash
npm install
cp .env.example .env   # configura tus credenciales de Appwrite
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Configurar Appwrite

1. Crea un proyecto en [Appwrite Cloud](https://cloud.appwrite.io).
2. En **Auth → Settings**, agrega el hostname desde el que abrirás la app (por ejemplo `localhost`) a los *Platforms* web.
3. Crea una base de datos y una colección `users` con estos atributos:
   - `userId` (String, requerido)
   - `name` (String, requerido)
   - `username` (String, requerido, **índice único** para poder buscar por usuario)
   - `email` (String, requerido)
   - `avatar` (String, opcional)
   - Permisos de lectura/escritura para `Users` (o `Any` si la app es pública) para permitir el registro.
4. Copia `.env.example` a `.env` y completa:
   - `VITE_APPWRITE_ENDPOINT`
   - `VITE_APPWRITE_PROJECT_ID`
   - `VITE_APPWRITE_DATABASE_ID`
   - `VITE_APPWRITE_USERS_COLLECTION_ID`

Con esto se habilitan **crear cuenta**, **iniciar sesión con correo o usuario** y **cerrar sesión** con Appwrite.

Si Appwrite no está configurado, la app sigue funcionando en **modo invitado** (con aviso en la pantalla de acceso).

## Estado de la integración

- ✅ Autenticación con Appwrite (registro, login por correo **o usuario**, sesión persistida, logout)
- ✅ Modo invitado (persistido localmente, sin cuenta)
- ✅ Publicaciones artificiales eliminadas (inicio vacío con estado de bienvenida)
- ⏳ Pendiente: persistir publicaciones, notas de voz, me gusta y mensajes en la base de datos de Appwrite (hoy son locales al navegador)
