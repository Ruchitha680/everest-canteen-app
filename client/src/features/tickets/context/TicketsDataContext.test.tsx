import { act } from 'react';
import renderer from 'react-test-renderer';

import type { Role } from '../../auth/types';
import { TicketsDataProvider, useTicketsData } from './TicketsDataContext';
import {
  createTicketRequest,
  deleteTicketRequest,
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
  resolveTicketRequest: jest.fn(),
  updateTicketRequest: jest.fn(),
  deleteTicketRequest: jest.fn(),
}));
jest.mock('../services/ticketsRealtime', () => ({
  subscribeToTicketUpdates: jest.fn(),
}));
jest.mock('../../auth/context/SessionContext', () => ({
  useSession: jest.fn(),
}));

const mockRemoteSyncEnabled = jest.mocked(remoteSyncEnabled);
const mockCreateTicket = jest.mocked(createTicketRequest);
const mockUpdateTicket = jest.mocked(updateTicketRequest);
const mockResolveTicket = jest.mocked(resolveTicketRequest);
const mockDeleteTicket = jest.mocked(deleteTicketRequest);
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

let snapshot: ReturnType<typeof useTicketsData> | null = null;

let pushTickets: ((tickets: Ticket[]) => void) | null = null;
let initialTickets: Ticket[] = [];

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
  if (initialTickets.length > 0) {
    const seeded = initialTickets;
    initialTickets = [];
    await act(async () => {
      pushTickets?.(seeded);
    });
  }
  return tree;
}

describe('TicketsDataContext', () => {
  beforeEach(() => {
    snapshot = null;
    pushTickets = null;
    initialTickets = [];
    mockRemoteSyncEnabled.mockReturnValue(true);
    makeSession('user-1', 'user');
    mockSubscribe.mockImplementation((onTickets) => {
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
    expect(mockSubscribe).not.toHaveBeenCalled();
  });

  it('keeps loaded tickets visible without a loader when re-enabled', async () => {
    const ticket = makeTicket();
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(
        <TicketsDataProvider enabled={false}>
          <Reader />
        </TicketsDataProvider>,
      );
    });

    await act(async () => {
      tree.update(
        <TicketsDataProvider enabled>
          <Reader />
        </TicketsDataProvider>,
      );
    });

    expect(ctx().isLoading).toBe(true);

    await act(async () => {
      pushTickets?.([ticket]);
    });

    expect(ctx().tickets).toEqual([ticket]);
    expect(ctx().isLoading).toBe(false);

    await act(async () => {
      tree.update(
        <TicketsDataProvider enabled={false}>
          <Reader />
        </TicketsDataProvider>,
      );
    });

    await act(async () => {
      tree.update(
        <TicketsDataProvider enabled>
          <Reader />
        </TicketsDataProvider>,
      );
    });

    expect(ctx().tickets).toEqual([ticket]);
    expect(ctx().isLoading).toBe(false);
  });

  it('hydrates from the live snapshot scoped to the viewer', async () => {
    const mine = makeTicket();
    initialTickets = [mine];

    await renderTree(<Reader />);

    expect(ctx().tickets).toEqual([mine]);
    expect(mockSubscribe).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ status: 'Open', category: 'electrician' }),
    );
  });

  it('does not resubscribe when a filter set changes nothing', async () => {
    mockSubscribe.mockClear();

    await renderTree(<Reader />);

    expect(mockSubscribe).toHaveBeenCalledTimes(1);

    await act(async () => {
      ctx().setFilters({ status: 'Open' });
      ctx().setFilters({ category: 'electrician' });
    });

    expect(mockSubscribe).toHaveBeenCalledTimes(1);
  });

  it('applies realtime snapshots over the current collection', async () => {
    await renderTree(<Reader />);
    await act(async () => {
      pushTickets?.([makeTicket({ id: 'TKT-200002', title: 'Sink clogged' })]);
    });
    expect(ctx().tickets.map((entry) => entry.title)).toEqual(['Sink clogged']);
  });

  it('orders realtime snapshots newest first', async () => {
    await renderTree(<Reader />);
    const older = makeTicket({
      id: 'TKT-200001',
      createdAt: '2026-08-25T10:00:00.000Z',
    });
    const newer = makeTicket({
      id: 'TKT-200002',
      createdAt: '2026-11-04T11:10:57.378Z',
    });

    await act(async () => {
      pushTickets?.([older, newer]);
    });

    expect(ctx().tickets.map((entry) => entry.id)).toEqual([
      'TKT-200002',
      'TKT-200001',
    ]);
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
    initialTickets = [existing];
    mockCreateTicket.mockRejectedValue(new Error('offline'));

    await renderTree(<Reader />);
    let succeeded = true;
    await act(async () => {
      succeeded = await ctx().reportTicket(DRAFT);
    });

    expect(succeeded).toBe(false);
    expect(ctx().tickets).toEqual([existing]);
  });

  it('keeps a created ticket hidden while the report form is open and reveals it on close', async () => {
    const created = makeTicket({ id: 'TKT-400004', title: 'Broken switch' });
    mockCreateTicket.mockResolvedValue(created);

    await renderTree(<Reader />);

    await act(async () => {
      ctx().setReportFormOpen(true);
    });
    let succeeded = false;
    await act(async () => {
      succeeded = await ctx().reportTicket(DRAFT);
    });

    expect(succeeded).toBe(true);
    expect(ctx().tickets.map((entry) => entry.id)).not.toContain(created.id);

    await act(async () => {
      ctx().setReportFormOpen(false);
    });

    expect(ctx().tickets.map((entry) => entry.id)).toEqual([created.id]);
  });

  it('reveals a submitted ticket in the Open tab when its category differs from the active filter', async () => {
    const created = makeTicket({
      id: 'TKT-400006',
      title: 'Tap leaking',
      category: 'plumber',
    });
    mockCreateTicket.mockResolvedValue(created);

    await renderTree(<Reader />);

    await act(async () => {
      ctx().setReportFormOpen(true);
    });
    await act(async () => {
      await ctx().reportTicket({
        ...DRAFT,
        title: 'Tap leaking',
        category: 'plumber',
      });
    });

    expect(ctx().tickets.map((entry) => entry.id)).not.toContain(created.id);

    await act(async () => {
      ctx().setReportFormOpen(false);
    });

    expect(ctx().tickets.map((entry) => entry.id)).toEqual([created.id]);
    expect(ctx().filters).toEqual({ status: 'Open', category: 'plumber' });
  });

  it('reveals a submitted ticket immediately when the form closed before the request resolved and its category differs', async () => {
    const created = makeTicket({
      id: 'TKT-400007',
      title: 'Tap leaking',
      category: 'plumber',
    });
    let resolveCreate!: (ticket: Ticket) => void;
    mockCreateTicket.mockImplementation(
      () =>
        new Promise<Ticket>((resolve) => {
          resolveCreate = resolve;
        }),
    );

    await renderTree(<Reader />);

    await act(async () => {
      ctx().setReportFormOpen(true);
    });

    let reportPromise!: Promise<boolean>;
    await act(async () => {
      reportPromise = ctx().reportTicket({
        ...DRAFT,
        title: 'Tap leaking',
        category: 'plumber',
      });
    });

    await act(async () => {
      ctx().setReportFormOpen(false);
    });

    await act(async () => {
      resolveCreate(created);
      await reportPromise;
    });

    expect(ctx().tickets.map((entry) => entry.id)).toEqual([created.id]);
    expect(ctx().filters).toEqual({ status: 'Open', category: 'plumber' });
  });

  it('filters the just-created ticket from realtime snapshots until the form closes', async () => {
    const created = makeTicket({ id: 'TKT-400004', title: 'Broken switch' });
    mockCreateTicket.mockResolvedValue(created);

    await renderTree(<Reader />);

    await act(async () => {
      ctx().setReportFormOpen(true);
    });
    await act(async () => {
      await ctx().reportTicket(DRAFT);
    });

    const colleague = makeTicket({ id: 'TKT-400005', title: 'Loose wiring' });
    await act(async () => {
      pushTickets?.([created, colleague]);
    });

    expect(
      ctx()
        .tickets.map((entry) => entry.id)
        .sort(),
    ).toEqual([colleague.id]);

    await act(async () => {
      ctx().setReportFormOpen(false);
    });

    expect(
      ctx()
        .tickets.map((entry) => entry.id)
        .sort(),
    ).toEqual([created.id, colleague.id].sort());
  });

  it('merges immediately when the form closed before the request resolved', async () => {
    const created = makeTicket({ id: 'TKT-400004', title: 'Broken switch' });
    let resolveCreate!: (ticket: Ticket) => void;
    mockCreateTicket.mockImplementation(
      () =>
        new Promise<Ticket>((resolve) => {
          resolveCreate = resolve;
        }),
    );

    await renderTree(<Reader />);

    await act(async () => {
      ctx().setReportFormOpen(true);
    });

    let reportPromise!: Promise<boolean>;
    await act(async () => {
      reportPromise = ctx().reportTicket(DRAFT);
    });

    await act(async () => {
      ctx().setReportFormOpen(false);
    });

    await act(async () => {
      resolveCreate(created);
      await reportPromise;
    });

    expect(ctx().tickets.map((entry) => entry.id)).toEqual([created.id]);
  });

  it('keeps an edited ticket at its old version while the edit form is open and reveals it on close', async () => {
    const existing = makeTicket({ title: 'Fan noisy' });
    const edited = makeTicket({ title: 'Rewired fan' });
    initialTickets = [existing];
    mockUpdateTicket.mockResolvedValue(edited);

    await renderTree(<Reader />);

    expect(ctx().tickets[0]?.title).toBe('Fan noisy');

    await act(async () => {
      ctx().setReportFormOpen(true, 'TKT-100001');
    });
    let succeeded = false;
    await act(async () => {
      succeeded = await ctx().updateTicket('TKT-100001', {
        title: 'Rewired fan',
        location: 'Block C / Room 9',
        category: 'electrician',
      });
    });

    expect(succeeded).toBe(true);
    expect(ctx().tickets[0]?.title).toBe('Fan noisy');

    await act(async () => {
      ctx().setReportFormOpen(false);
    });

    expect(ctx().tickets[0]?.title).toBe('Rewired fan');
  });

  it('filters the edited ticket from realtime snapshots until the form closes', async () => {
    const existing = makeTicket({ title: 'Fan noisy' });
    const edited = makeTicket({ title: 'Rewired fan', category: 'plumber' });
    initialTickets = [existing];

    await renderTree(<Reader />);

    await act(async () => {
      ctx().setReportFormOpen(true, 'TKT-100001');
    });

    await act(async () => {
      pushTickets?.([edited]);
    });

    expect(ctx().tickets[0]?.title).toBe('Fan noisy');

    await act(async () => {
      ctx().setReportFormOpen(false);
    });

    expect(ctx().tickets[0]?.title).toBe('Fan noisy');
  });

  it('merges immediately when the edit form closed before the request resolved', async () => {
    const existing = makeTicket({ title: 'Fan noisy' });
    const edited = makeTicket({ title: 'Rewired fan' });
    let resolveUpdate!: (ticket: Ticket) => void;
    initialTickets = [existing];
    mockUpdateTicket.mockImplementation(
      () =>
        new Promise<Ticket>((resolve) => {
          resolveUpdate = resolve;
        }),
    );

    await renderTree(<Reader />);

    await act(async () => {
      ctx().setReportFormOpen(true, 'TKT-100001');
    });

    let updatePromise!: Promise<boolean>;
    await act(async () => {
      updatePromise = ctx().updateTicket('TKT-100001', {
        title: 'Rewired fan',
        location: 'Block C / Room 9',
        category: 'electrician',
      });
    });

    await act(async () => {
      ctx().setReportFormOpen(false);
    });

    await act(async () => {
      resolveUpdate(edited);
      await updatePromise;
    });

    expect(ctx().tickets[0]?.title).toBe('Rewired fan');
  });

  it('updateTicket merges the edited ticket from the response', async () => {
    const edited = makeTicket({ title: 'Rewired fan', location: 'Block A' });
    mockUpdateTicket.mockResolvedValue(edited);

    await renderTree(<Reader />);
    let succeeded = false;
    await act(async () => {
      succeeded = await ctx().updateTicket('TKT-100001', {
        title: 'Rewired fan',
        location: 'Block A',
        category: 'electrician',
      });
    });

    expect(succeeded).toBe(true);
    expect(ctx().tickets[0]?.title).toBe('Rewired fan');
    expect(ctx().tickets[0]?.location).toBe('Block A');
  });

  it('resolveTicket drops the ticket from the Open view and serves it under Resolved', async () => {
    const existing = makeTicket();
    const resolved = makeTicket({ status: 'Resolved' });
    initialTickets = [existing];
    mockResolveTicket.mockResolvedValue(resolved);

    await renderTree(<Reader />);
    let succeeded = false;
    await act(async () => {
      succeeded = await ctx().resolveTicket('TKT-100001');
    });

    expect(succeeded).toBe(true);
    expect(mockResolveTicket).toHaveBeenCalledWith('TKT-100001');

    expect(ctx().tickets).toEqual([]);

    await act(async () => {
      ctx().setFilters({ status: 'Resolved' });
    });
    await act(async () => {
      pushTickets?.([resolved]);
    });

    expect(ctx().tickets[0]?.status).toBe('Resolved');
  });

  it('deleteTicket removes the ticket from the collection on success', async () => {
    const existing = makeTicket();
    initialTickets = [existing];
    mockDeleteTicket.mockResolvedValue({ deleted: true });

    await renderTree(<Reader />);
    expect(ctx().tickets).toHaveLength(1);

    let succeeded = false;
    await act(async () => {
      succeeded = await ctx().deleteTicket('TKT-100001');
    });

    expect(succeeded).toBe(true);
    expect(mockDeleteTicket).toHaveBeenCalledWith('TKT-100001');
    expect(ctx().tickets).toEqual([]);
  });

  it('deleteTicket keeps the ticket and returns false on failure', async () => {
    const existing = makeTicket();
    initialTickets = [existing];
    mockDeleteTicket.mockResolvedValue(null);

    await renderTree(<Reader />);

    let succeeded = false;
    await act(async () => {
      succeeded = await ctx().deleteTicket('TKT-100001');
    });

    expect(succeeded).toBe(false);
    expect(ctx().tickets).toEqual([existing]);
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
});
