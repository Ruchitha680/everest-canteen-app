import { act } from 'react';
import renderer from 'react-test-renderer';

import type { Role } from '../../auth/types';
import { TicketsDataProvider, useTicketsData } from './TicketsDataContext';
import {
  createTicketRequest,
  fetchTickets,
  resolveTicketRequest,
  updateTicketRequest,
} from '../services/ticketApi';
import { subscribeToTicketUpdates } from '../services/ticketsRealtime';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import type { Ticket, TicketDraft } from '../types';

jest.mock('../../menu/services/menuApi', () => ({
  remoteSyncEnabled: jest.fn(),
}));
jest.mock('../services/ticketApi', () => ({
  createTicketRequest: jest.fn(),
  fetchTickets: jest.fn(),
  resolveTicketRequest: jest.fn(),
  updateTicketRequest: jest.fn(),
}));
jest.mock('../services/ticketsRealtime', () => ({
  subscribeToTicketUpdates: jest.fn(),
}));
jest.mock('../../auth/context/SessionContext', () => ({
  useSession: jest.fn(),
}));

const mockRemoteSyncEnabled = jest.mocked(remoteSyncEnabled);
const mockFetchTickets = jest.mocked(fetchTickets);
const mockCreateTicket = jest.mocked(createTicketRequest);
const mockUpdateTicket = jest.mocked(updateTicketRequest);
const mockResolveTicket = jest.mocked(resolveTicketRequest);
const mockSubscribe = jest.mocked(subscribeToTicketUpdates);

function makeSession(sessionUid: string | null, role: Role | null): void {
  const useSession = jest.requireMock('../../auth/context/SessionContext')
    .useSession as jest.Mock;
  useSession.mockReturnValue({
    role,
    uid: sessionUid,
    setRole: jest.fn(),
    clearRole: jest.fn(),
    getIdToken: jest.fn(() => Promise.resolve('test-token')),
  });
}

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 'TKT-100001',
    title: 'Fan noisy',
    location: 'Block C / Room 9',
    category: 'electrician',
    description: '',
    time: 'Today · 10:00 AM',
    createdAt: '2026-08-25T10:00:00.000Z',
    raisedByUid: 'user-1',
    raisedByRole: 'user',
    raisedByName: 'Alex Johnson',
    status: 'Open',
    ...overrides,
  };
}

const DRAFT: TicketDraft = {
  title: 'Fan noisy',
  location: 'Block C / Room 9',
  category: 'electrician',
};

let snapshot: {
  tickets: Ticket[];
  reportTicket: (draft: TicketDraft) => Promise<boolean>;
  updateTicket: (
    ticketId: string,
    draft: Pick<TicketDraft, 'title' | 'location' | 'category'>,
  ) => Promise<boolean>;
  resolveTicket: (id: string) => Promise<boolean>;
  chefHasUnseenTickets: boolean;
  latestChefNotification: Ticket | null;
  acknowledgeChefNotification: () => void;
  markChefTicketsViewed: () => void;
} | null = null;

/** Latest onTickets handler handed to the realtime subscription. */
let pushTickets: ((tickets: Ticket[]) => void) | null = null;

function ctx() {
  if (!snapshot) {
    throw new Error('provider not rendered');
  }
  return snapshot;
}

function Reader() {
  snapshot = useTicketsData();
  return null;
}

async function renderTree(children: React.ReactNode) {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <TicketsDataProvider>{children}</TicketsDataProvider>,
    );
  });
  return tree;
}

describe('TicketsDataContext', () => {
  beforeEach(() => {
    snapshot = null;
    pushTickets = null;
    mockRemoteSyncEnabled.mockReturnValue(true);
    makeSession('user-1', 'user');
    mockFetchTickets.mockResolvedValue([]);
    mockSubscribe.mockImplementation((_options, onTickets) => {
      pushTickets = onTickets;
      return () => {
        pushTickets = null;
      };
    });
  });

  it('starts empty until a session plus remote sync provide data', async () => {
    makeSession(null, null);
    await renderTree(<Reader />);
    expect(ctx().tickets).toEqual([]);
    expect(mockFetchTickets).not.toHaveBeenCalled();
  });

  it('hydrates from the API scoped to the viewer and stays live', async () => {
    const mine = makeTicket();
    mockFetchTickets.mockResolvedValue([mine]);

    await renderTree(<Reader />);

    expect(ctx().tickets).toEqual([mine]);
    expect(mockFetchTickets).toHaveBeenCalledWith(false);
    expect(mockSubscribe).toHaveBeenCalledWith(
      { isChef: false, sessionUid: 'user-1' },
      expect.any(Function),
    );
  });

  it('applies realtime snapshots over the current collection', async () => {
    await renderTree(<Reader />);
    await act(async () => {
      pushTickets?.([makeTicket({ id: 'TKT-200002', title: 'Sink clogged' })]);
    });
    expect(ctx().tickets.map((entry) => entry.title)).toEqual(['Sink clogged']);
  });

  it('reportTicket merges the persisted ticket and reports success', async () => {
    const created = makeTicket();
    mockCreateTicket.mockResolvedValue(created);

    await renderTree(<Reader />);
    let succeeded = false;
    await act(async () => {
      succeeded = await ctx().reportTicket(DRAFT);
    });

    expect(succeeded).toBe(true);
    expect(mockCreateTicket).toHaveBeenCalledWith({
      title: 'Fan noisy',
      location: 'Block C / Room 9',
      category: 'electrician',
    });
    expect(ctx().tickets.map((entry) => entry.id)).toEqual([created.id]);
  });

  it('reportTicket keeps state intact and returns false on failure', async () => {
    const existing = makeTicket({ id: 'TKT-300003' });
    mockFetchTickets.mockResolvedValue([existing]);
    mockCreateTicket.mockRejectedValue(new Error('offline'));

    await renderTree(<Reader />);
    let succeeded = true;
    await act(async () => {
      succeeded = await ctx().reportTicket(DRAFT);
    });

    expect(succeeded).toBe(false);
    expect(ctx().tickets).toEqual([existing]);
  });

  it('updateTicket merges the edited ticket from the response', async () => {
    const edited = makeTicket({ title: 'Rewired fan', category: 'plumber' });
    mockUpdateTicket.mockResolvedValue(edited);

    await renderTree(<Reader />);
    let succeeded = false;
    await act(async () => {
      succeeded = await ctx().updateTicket('TKT-100001', {
        title: 'Rewired fan',
        location: 'Block C / Room 9',
        category: 'plumber',
      });
    });

    expect(succeeded).toBe(true);
    expect(ctx().tickets[0]?.title).toBe('Rewired fan');
    expect(ctx().tickets[0]?.category).toBe('plumber');
  });

  it('resolveTicket flips the matching ticket via the API response', async () => {
    const existing = makeTicket();
    mockFetchTickets.mockResolvedValue([existing]);
    mockResolveTicket.mockResolvedValue(makeTicket({ status: 'Resolved' }));

    await renderTree(<Reader />);
    let succeeded = false;
    await act(async () => {
      succeeded = await ctx().resolveTicket('TKT-100001');
    });

    expect(succeeded).toBe(true);
    expect(mockResolveTicket).toHaveBeenCalledWith('TKT-100001', false);
    expect(ctx().tickets[0]?.status).toBe('Resolved');
  });

  it('throws when used outside the provider', async () => {
    let message = '';
    function Outside() {
      try {
        useTicketsData();
      } catch (error) {
        message = error instanceof Error ? error.message : '';
      }
      return null;
    }
    await act(async () => {
      renderer.create(<Outside />);
    });
    expect(message).toMatch(
      /useTicketsData must be used within a TicketsDataProvider/,
    );
  });

  describe('chef in-app notification (spec 012)', () => {
    it('flags a new User-raised ticket as unseen for the Chef', async () => {
      makeSession('chef-1', 'chef');
      await renderTree(<Reader />);

      const fresh = makeTicket({ id: 'TKT-700001', raisedByUid: 'user-9' });

      await act(async () => {
        pushTickets?.([fresh]);
      });

      expect(ctx().chefHasUnseenTickets).toBe(true);
      expect(ctx().latestChefNotification?.id).toBe('TKT-700001');
    });

    it('fires once per new ticket even when the same snapshot re-fires', async () => {
      makeSession('chef-1', 'chef');
      await renderTree(<Reader />);

      const fresh = makeTicket({ id: 'TKT-700002', raisedByUid: 'user-9' });
      const snapshot: Ticket[] = [fresh];

      await act(async () => {
        pushTickets?.(snapshot);
        pushTickets?.(snapshot);
        pushTickets?.(snapshot);
      });

      // Still one unseen flag and the banner stays on the single new ticket.
      expect(ctx().chefHasUnseenTickets).toBe(true);
      expect(ctx().latestChefNotification?.id).toBe('TKT-700002');
    });

    it('ignores pre-existing tickets and Chef-raised tickets', async () => {
      const preExisting = makeTicket({ id: 'TKT-700003' });
      const chefRaised = makeTicket({
        id: 'TKT-700004',
        raisedByRole: 'chef',
        raisedByUid: 'chef-1',
      });

      // The initial fetch seeds the seen set, so a re-fired snapshot that
      // carries the same ticket must not re-notify.
      mockFetchTickets.mockResolvedValue([preExisting]);

      makeSession('chef-1', 'chef');
      await renderTree(<Reader />);

      await act(async () => {
        pushTickets?.([preExisting, chefRaised]);
      });

      expect(ctx().chefHasUnseenTickets).toBe(false);
      expect(ctx().latestChefNotification).toBeNull();
    });

    it('clears the unseen flag via markChefTicketsViewed', async () => {
      makeSession('chef-1', 'chef');
      await renderTree(<Reader />);

      await act(async () => {
        pushTickets?.([
          makeTicket({ id: 'TKT-700005', raisedByUid: 'user-9' }),
        ]);
      });

      expect(ctx().chefHasUnseenTickets).toBe(true);

      await act(async () => {
        ctx().markChefTicketsViewed();
      });

      expect(ctx().chefHasUnseenTickets).toBe(false);
      expect(ctx().latestChefNotification?.id).toBe('TKT-700005');
    });

    it('acknowledges the banner without touching the unseen flag', async () => {
      makeSession('chef-1', 'chef');
      await renderTree(<Reader />);

      await act(async () => {
        pushTickets?.([
          makeTicket({ id: 'TKT-700006', raisedByUid: 'user-9' }),
        ]);
      });

      await act(async () => {
        ctx().acknowledgeChefNotification();
      });

      expect(ctx().latestChefNotification).toBeNull();
      expect(ctx().chefHasUnseenTickets).toBe(true);
    });

    it('never flags tickets for a User viewer', async () => {
      makeSession('user-1', 'user');
      await renderTree(<Reader />);

      await act(async () => {
        pushTickets?.([
          makeTicket({ id: 'TKT-700007', raisedByUid: 'user-9' }),
        ]);
      });

      expect(ctx().chefHasUnseenTickets).toBe(false);
      expect(ctx().latestChefNotification).toBeNull();
    });
  });
});
