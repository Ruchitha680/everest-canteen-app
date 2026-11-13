import {
  applyTicketUpdate,
  matchesFilters,
  sortTicketsNewestFirst,
} from './ticketService';
import { ALL_CATEGORY_ID, type Ticket, type TicketFilters } from '../types';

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
  describe('matchesFilters', () => {
    const filters: TicketFilters = { status: 'Open', category: 'electrician' };

    it('keeps tickets that match both the status and category', () => {
      expect(matchesFilters(ticket(), filters)).toBe(true);
    });

    it('rejects tickets whose status differs', () => {
      expect(matchesFilters(ticket({ status: 'Resolved' }), filters)).toBe(
        false,
      );
    });

    it('rejects tickets whose category differs', () => {
      expect(matchesFilters(ticket({ category: 'plumber' }), filters)).toBe(
        false,
      );
    });

    it('ignores the category when it is "all"', () => {
      expect(
        matchesFilters(ticket({ category: 'cleaner' }), {
          status: 'Open',
          category: ALL_CATEGORY_ID,
        }),
      ).toBe(true);
    });

    it('keeps every ticket when no filters are active', () => {
      expect(matchesFilters(ticket({ status: 'Resolved' }), undefined)).toBe(
        true,
      );
    });
  });

  describe('sortTicketsNewestFirst', () => {
    it('orders tickets by creation time descending', () => {
      const oldest = ticket({
        id: 'oldest',
        createdAt: '2026-08-25T10:00:00.000Z',
      });
      const newest = ticket({
        id: 'newest',
        createdAt: '2026-11-04T11:10:57.378Z',
      });
      const middle = ticket({
        id: 'middle',
        createdAt: '2026-09-01T10:00:00.000Z',
      });

      expect(
        sortTicketsNewestFirst([oldest, newest, middle]).map(
          (entry) => entry.id,
        ),
      ).toEqual(['newest', 'middle', 'oldest']);
    });

    it('keeps undated tickets after dated tickets', () => {
      const dated = ticket({
        id: 'dated',
        createdAt: '2026-11-04T11:10:57.378Z',
      });
      const undated = ticket({ id: 'undated', createdAt: null });

      expect(
        sortTicketsNewestFirst([undated, dated]).map((entry) => entry.id),
      ).toEqual(['dated', 'undated']);
    });

    it('does not mutate the input list', () => {
      const tickets = [ticket({ id: 'a' }), ticket({ id: 'b' })];

      sortTicketsNewestFirst(tickets);

      expect(tickets.map((entry) => entry.id)).toEqual(['a', 'b']);
    });
  });

  describe('applyTicketUpdate', () => {
    it('replaces the matching ticket in place', () => {
      const original = ticket({ id: 'a' });
      const updated = ticket({ id: 'a', status: 'Resolved' });

      const next = applyTicketUpdate([original, ticket({ id: 'b' })], updated);

      expect(next.map((entry) => entry.status)).toEqual(['Resolved', 'Open']);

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
