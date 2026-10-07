import { applyTicketUpdate, matchesFilters } from './ticketService';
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
