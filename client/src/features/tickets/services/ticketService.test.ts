import {
  applyTicketUpdate,
  createTicket,
  resolveTicket,
  ticketsForCategory,
  ticketsForStatus,
} from './ticketService';
import { ALL_CATEGORY_ID, type Ticket } from '../types';

const base: Omit<Ticket, 'id'> = {
  title: 'Ceiling fan not working',
  location: 'Block A / Room 101',
  category: 'electrician',
  description: '',
  time: '2h ago',
  createdAt: null,
  raisedByUid: '',
  raisedByRole: 'user',
  raisedByName: '',
  status: 'Open',
};

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return { id: 't1', ...base, ...overrides };
}

describe('ticketService', () => {
  describe('ticketsForCategory', () => {
    it('returns only tickets of the requested category, preserving order', () => {
      const tickets = [
        ticket({ id: 'a', category: 'electrician' }),
        ticket({ id: 'b', category: 'plumber' }),
        ticket({ id: 'c', category: 'electrician' }),
      ];
      expect(
        ticketsForCategory(tickets, 'electrician').map((t) => t.id),
      ).toEqual(['a', 'c']);
    });

    it('returns an empty array when no tickets match', () => {
      expect(ticketsForCategory([ticket()], 'cleaner')).toEqual([]);
    });

    it('returns all tickets when category is "all"', () => {
      const tickets = [
        ticket({ id: 'a', category: 'electrician' }),
        ticket({ id: 'b', category: 'plumber' }),
        ticket({ id: 'c', category: 'cleaner' }),
      ];
      expect(ticketsForCategory(tickets, ALL_CATEGORY_ID)).toEqual(tickets);
    });
  });

  describe('ticketsForStatus', () => {
    it('returns only tickets with the requested status', () => {
      const tickets = [
        ticket({ id: 'a', status: 'Open' }),
        ticket({ id: 'b', status: 'Resolved' }),
        ticket({ id: 'c', status: 'Resolved' }),
      ];
      expect(ticketsForStatus(tickets, 'Resolved').map((t) => t.id)).toEqual([
        'b',
        'c',
      ]);
      expect(ticketsForStatus(tickets, 'Open').map((t) => t.id)).toEqual(['a']);
    });

    it('returns an empty array when no tickets match', () => {
      expect(
        ticketsForStatus([ticket({ status: 'Open' })], 'Resolved'),
      ).toEqual([]);
    });
  });

  describe('createTicket', () => {
    it('builds an Open ticket with a unique id and trimmed fields', () => {
      const created = createTicket({
        title: '  Leaky tap  ',
        location: ' Block B / Kitchen ',
        category: 'plumber',
      });
      expect(created.title).toBe('Leaky tap');
      expect(created.location).toBe('Block B / Kitchen');
      expect(created.category).toBe('plumber');
      expect(created.status).toBe('Open');
      expect(created.time).toBe('Just now');
      expect(created.id.length).toBeGreaterThan(0);
    });

    it('generates distinct ids for successive creations', () => {
      const draft = { title: 'x', location: 'y', category: 'other' as const };
      const ids = new Set([
        createTicket(draft).id,
        createTicket(draft).id,
        createTicket(draft).id,
      ]);
      expect(ids.size).toBe(3);
    });

    it('honours an explicit id override (deterministic tests)', () => {
      const created = createTicket(
        { title: 't', location: 'l', category: 'other' },
        'fixed-id',
      );
      expect(created.id).toBe('fixed-id');
    });
  });

  describe('resolveTicket', () => {
    it('flips only the matching ticket to Resolved', () => {
      const tickets = [
        ticket({ id: 'a' }),
        ticket({ id: 'b' }),
        ticket({ id: 'c' }),
      ];
      const next = resolveTicket(tickets, 'b');
      expect(next.map((t) => t.status)).toEqual(['Open', 'Resolved', 'Open']);
      // Pure helper: original collection untouched.
      expect(tickets.find((t) => t.id === 'b')?.status).toBe('Open');
    });

    it('is a no-op for unknown ids', () => {
      const tickets = [ticket()];
      expect(resolveTicket(tickets, 'missing')).toBe(tickets);
    });
  });

  describe('applyTicketUpdate', () => {
    it('replaces the matching ticket in place', () => {
      const original = ticket({ id: 'a' });
      const updated = ticket({ id: 'a', status: 'Resolved' });

      const next = applyTicketUpdate([original, ticket({ id: 'b' })], updated);

      expect(next.map((entry) => entry.status)).toEqual(['Resolved', 'Open']);
      // Pure helper: original collection untouched.
      expect(original.status).toBe('Open');
    });

    it('prepends tickets it has never seen (snapshot race safety)', () => {
      const incoming = ticket({ id: 'new' });

      expect(applyTicketUpdate([], incoming).map((entry) => entry.id)).toEqual([
        'new',
      ]);
    });
  });
});
