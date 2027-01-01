# OpenRed

**OpenRed** es una página web para compartir opiniones de forma **anónima**.  
Sin cuentas, sin perfiles públicos, sin juicios: solo voces honestas.

Hecho en Guatemala 💙

## Características

- Publicar opiniones de forma anónima (sin registro)
- Categorías y tono para cada opinión
- Reacciones: *Apoyo*, *Me pasa*, *Me importa*
- Filtro por categoría y orden (recientes / más apoyadas)
- Persistencia local en el navegador (localStorage)
- Diseño responsive

## Stack

- React + TypeScript + Vite
- Tailwind CSS

## Desarrollo

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Nota

Esta versión guarda las opiniones en el navegador de cada persona (local). Para un muro compartido entre todos, se puede conectar a un backend (por ejemplo Supabase/Firebase).
