# OpenRed 💙

OpenRed Hecho En Guatemala.

Red social de solo texto y voz: menos ruido, más conversación.

## Stack

- React + TypeScript + Vite
- Tailwind CSS
- lucide-react
- Appwrite Web SDK

## Proyecto Appwrite

El cliente (`src/lib/appwrite.ts`) viene configurado con:

- **Endpoint:** `https://nyc.cloud.appwrite.io/v1`
- **Project ID:** `6b347f34000715e35615`
- **Project Name:** `OpenRed`

Al arrancar la app se ejecuta `client.ping()` **una sola vez** (`src/main.tsx`). El resultado se muestra en consola (`[OpenRed] Appwrite ping OK`) y en un indicador de estado en la pantalla de acceso y en el menú de cuenta.

## Desarrollo

```bash
npm install
npm run dev
```

Abre http://localhost:5173.

## Build

```bash
npm run build
npm run preview
```

## Colección de usuarios (opcional, para login por usuario)

En Appwrite agrega tu hostname (`localhost`) en **Auth → Platforms**, crea una base de datos y una colección `users` con:

- `userId` (String, requerido)
- `name` (String, requerido)
- `username` (String, requerido, **índice único**)
- `email` (String, requerido)
- `avatar` (String, opcional)

Luego copia `.env.example` a `.env` y completa `VITE_APPWRITE_DATABASE_ID` y `VITE_APPWRITE_USERS_COLLECTION_ID`. Sin esto, el registro y el login por **correo** ya funcionan con el SDK, pero no el login por **usuario** ni el guardado de perfiles.

## Estado de la integración

- ✅ SDK de Appwrite configurado con el proyecto OpenRed + `client.ping()` al iniciar
- ✅ Registro, login por correo (o usuario si hay colección), sesión persistida, logout
- ✅ Modo invitado
- ✅ Publicaciones artificiales eliminadas
- ⏳ Pendiente: persistir publicaciones, notas de voz, me gusta y mensajes en Appwrite
