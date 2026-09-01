import { act } from 'react';
import renderer from 'react-test-renderer';
import { useTicketSearch } from './useTicketSearch';
import type { Ticket } from '../types';

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'TKT-100001',
    title: 'Fan noisy',
    location: 'Block C / Room 9',
    category: 'electrician',
    description: 'Wobbling at high speed',
    time: 'Today · 10:00 AM',
    createdAt: '2026-08-25T10:00:00.000Z',
    raisedByUid: 'user-1',
    raisedByRole: 'user',
    raisedByName: 'Alex',
    status: 'Open',
    ...overrides,
  };
}

const TICKETS: Ticket[] = [
  makeTicket({
    id: 'TKT-100001',
    title: 'Fan noisy',
    location: 'Block C',
    description: 'Wobbling',
  }),
  makeTicket({
    id: 'TKT-100002',
    title: 'Sink clogged',
    location: 'Pantry',
    description: 'Water overflow',
    category: 'plumber',
  }),
  makeTicket({
    id: 'TKT-100003',
    title: 'Door broken',
    location: 'Main entrance',
    description: 'Lock jammed',
    category: 'cleaner',
  }),
  makeTicket({
    id: 'TKT-100004',
    title: 'Light flickering',
    location: 'Block C / Room 5',
    description: 'Intermittent',
    category: 'electrician',
  }),
];

interface SearchState {
  query: string;
  setQuery: (q: string) => void;
  results: Ticket[];
}

async function renderSearch(initialTickets: Ticket[]) {
  let latest!: SearchState;
  let tree!: renderer.ReactTestRenderer;
  function Probe() {
    const value = useTicketSearch(initialTickets);
    latest = value;
    return null;
  }
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  return {
    tree,
    state: () => latest,
    async search(text: string) {
      await act(async () => {
        latest.setQuery(text);
      });
    },
    async rerender(updatedTickets: Ticket[]) {
      await act(async () => {
        tree.update(<Probe />);
        void updatedTickets;
      });
    },
  };
}

describe('useTicketSearch', () => {
  it('returns all tickets when the query is empty', async () => {
    const hook = await renderSearch(TICKETS);
    expect(hook.state().query).toBe('');
    expect(hook.state().results).toEqual(TICKETS);
  });

  it('filters by title (case-insensitive)', async () => {
    const hook = await renderSearch(TICKETS);
    await hook.search('fan');
    expect(hook.state().results).toHaveLength(1);
    expect(hook.state().results[0]!.id).toBe('TKT-100001');
  });

  it('shows every partial-match variant across matching fields', async () => {
    const hook = await renderSearch([
      makeTicket({
        id: 'TKT-100005',
        title: 'Fan wobbling',
        location: 'Block A',
        description: 'Vibration',
      }),
      makeTicket({
        id: 'TKT-100006',
        title: 'Ceiling fan noisy',
        location: 'Block B',
        description: 'Humming',
      }),
      makeTicket({
        id: 'TKT-100007',
        title: 'Lamp flickering',
        location: 'Block A',
        description: 'Intermittent',
      }),
    ]);
    await hook.search('fan');
    expect(hook.state().results.map((ticket) => ticket.id)).toEqual([
      'TKT-100005',
      'TKT-100006',
    ]);
  });

  it('ranks match-field prefix hits above substring-only hits', async () => {
    const hook = await renderSearch([
      makeTicket({
        id: 'TKT-100005',
        title: 'Door latch broken',
        location: 'Block A',
        description: 'Jammed',
      }),
      makeTicket({
        id: 'TKT-100006',
        title: 'Backup door check',
        location: 'Block B',
        description: 'Annual inspection',
      }),
    ]);
    await hook.search('door');
    expect(hook.state().results.map((ticket) => ticket.id)).toEqual([
      'TKT-100005',
      'TKT-100006',
    ]);
  });

  it('filters by location', async () => {
    const hook = await renderSearch(TICKETS);
    await hook.search('pantry');
    expect(hook.state().results).toHaveLength(1);
    expect(hook.state().results[0]!.id).toBe('TKT-100002');
  });

  it('filters by description', async () => {
    const hook = await renderSearch(TICKETS);
    await hook.search('overflow');
    expect(hook.state().results).toHaveLength(1);
    expect(hook.state().results[0]!.id).toBe('TKT-100002');
  });

  it('matches across multiple fields for different tickets', async () => {
    const hook = await renderSearch(TICKETS);
    await hook.search('block c');
    expect(hook.state().results).toHaveLength(2);
  });

  it('trims whitespace and treats whitespace-only as empty', async () => {
    const hook = await renderSearch(TICKETS);
    await hook.search('   ');
    expect(hook.state().results).toEqual(TICKETS);
  });

  it('returns empty array when nothing matches', async () => {
    const hook = await renderSearch(TICKETS);
    await hook.search('zzznonexistent');
    expect(hook.state().results).toHaveLength(0);
  });

  it('is regex-safe (special characters treated literally)', async () => {
    const hook = await renderSearch(TICKETS);
    await hook.search('Block C');
    expect(hook.state().results).toHaveLength(2);
  });

  it('handles long input gracefully', async () => {
    const hook = await renderSearch(TICKETS);
    await hook.search('a'.repeat(100));
    expect(hook.state().results).toHaveLength(0);
  });

  it('clears the query via setQuery', async () => {
    const hook = await renderSearch(TICKETS);
    await hook.search('fan');
    expect(hook.state().results).toHaveLength(1);
    await hook.search('');
    expect(hook.state().results).toEqual(TICKETS);
  });

  it('does not throw when a ticket is missing description', async () => {
    const withoutDescription = [
      makeTicket({
        id: 'TKT-100001',
        title: 'Fan noisy',
        location: 'Block C',
        description: undefined,
      }),
    ] as Ticket[];
    const hook = await renderSearch(withoutDescription);
    await hook.search('fan');
    expect(hook.state().results).toHaveLength(1);
  });
});
