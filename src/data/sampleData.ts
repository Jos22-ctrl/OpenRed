import type { Conversation, Post, Trend, User } from './types';

export const currentUser: User = {
  id: 'u-alex',
  name: 'Álex',
  handle: 'alex',
  avatar: 'AR',
  online: true,
};

export const users = {
  lucia: { id: 'u-lucia', name: 'Lucía Navarro', handle: 'lucian', avatar: 'LN', online: true } as User,
  mateo: { id: 'u-mateo', name: 'Mateo Ruiz', handle: 'mateoruiz', avatar: 'MR', online: false } as User,
  sofia: { id: 'u-sofia', name: 'Sofía Torres', handle: 'sofiat', avatar: 'ST', online: false } as User,
};

export const initialPosts: Post[] = [
  {
    id: 'p1',
    author: users.lucia,
    timeLabel: '12 min',
    text: 'Pregunta para empezar el día: ¿qué pequeña cosa te ha hecho sonreír esta semana? A mí, una librería que encontré por casualidad.',
    replies: 12,
    reposts: 5,
    likes: 48,
    liked: false,
    reposted: false,
    saved: false,
  },
  {
    id: 'p2',
    author: users.mateo,
    timeLabel: '35 min',
    text: 'Ayer hablamos de cómo nacen las buenas ideas. Aquí va la reflexión que me quedó dando vueltas.',
    voice: { id: 'v-mateo', durationSec: 38 },
    replies: 8,
    reposts: 3,
    likes: 31,
    liked: false,
    reposted: false,
    saved: false,
  },
  {
    id: 'p3',
    author: users.sofia,
    timeLabel: '1 h',
    text: 'Hoy me animé a escribir sin borrar la primera frase. A veces empezar ya es suficiente.',
    replies: 6,
    reposts: 2,
    likes: 24,
    liked: false,
    reposted: false,
    saved: false,
  },
];

export const conversations: Conversation[] = [
  {
    id: 'c1',
    user: users.lucia,
    preview: '¿Tienes un minuto para hablar?',
    timeLabel: 'Ahora',
    unread: true,
    selected: true,
  },
  {
    id: 'c2',
    user: users.mateo,
    preview: 'Te mandé una nota de voz.',
    timeLabel: '20 min',
    unread: false,
    selected: false,
  },
];

export const trends: Trend[] = [
  { id: 't1', category: 'Diseño y creatividad', tag: '#PequeñasIdeas', postsLabel: '1,2 mil publicaciones' },
  { id: 't2', category: 'Cultura', tag: '#ClubDeLectura', postsLabel: '856 publicaciones' },
  { id: 't3', category: 'Conversación', tag: '#LoQueAprendíHoy', postsLabel: '430 publicaciones' },
];
