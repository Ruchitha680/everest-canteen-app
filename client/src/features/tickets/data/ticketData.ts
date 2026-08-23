import type { Ticket } from '../types';

/** Seed data so the screen has content before anyone reports anything. */
export const INITIAL_TICKETS: Ticket[] = [
  {
    id: 'seed-1',
    title: 'Projector socket sparking',
    location: 'Auditorium / Stage left',
    category: 'electrician',
    time: '10 min ago',
    status: 'Open',
  },
  {
    id: 'seed-2',
    title: 'Kitchen tap dripping continuously',
    location: 'Main kitchen / Sink 2',
    category: 'plumber',
    time: '1h ago',
    status: 'Open',
  },
  {
    id: 'seed-3',
    title: 'Dining floor needs mopping',
    location: 'Dining hall / Entrance side',
    category: 'cleaner',
    time: '3h ago',
    status: 'Resolved',
  },
  // "other" intentionally empty so the zero-ticket state is reachable
  // (same approach as menu's specials seed).
  {
    id: 'seed-5',
    title: 'Tube light flickering near counter',
    location: 'Serving counter / Bay 1',
    category: 'electrician',
    time: 'Yesterday',
    status: 'Resolved',
  },
];
