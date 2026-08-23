import type { Ticket } from '../types';

/** Seed data so the screen has content before anyone reports anything. */
export const INITIAL_TICKETS: Ticket[] = [
  {
    id: 'seed-1',
    title: 'Lobby floor needs deep clean',
    location: 'Main Lobby',
    category: 'electrician',
    time: 'Yesterday, 9:00 AM',
    status: 'Open',
  },
  {
    id: 'seed-2',
    title: 'Lobby floor needs deep clean',
    location: 'Main Lobby',
    category: 'plumber',
    time: 'Yesterday, 9:00 AM',
    status: 'Open',
  },
  {
    id: 'seed-3',
    title: 'Lobby floor needs deep clean',
    location: 'Main Lobby',
    category: 'cleaner',
    time: 'Yesterday, 9:00 AM',
    status: 'Open',
  },
  // "other" intentionally empty so the zero-ticket state is reachable
  // (same approach as menu's specials seed).
  {
    id: 'seed-5',
    title: 'Lobby floor needs deep clean',
    location: 'Main Lobby',
    category: 'electrician',
    time: 'Yesterday, 9:00 AM',
    status: 'Open',
  },
];
