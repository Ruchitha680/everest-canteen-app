import {
  applyTicketUpdate,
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
