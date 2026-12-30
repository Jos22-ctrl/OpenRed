import type { Conversation, Post, Trend, User } from './types';

export const conversations: Conversation[] = [];

export const trends: Trend[] = [
  { id: 't1', category: 'Comunidad', tag: '#OpenRed', postsLabel: 'Empieza la conversación' },
  { id: 't2', category: 'Cultura', tag: '#Voces', postsLabel: 'Comparte lo que piensas' },
  { id: 't3', category: 'Conversación', tag: '#MenosRuido', postsLabel: 'Más conversación' },
];
