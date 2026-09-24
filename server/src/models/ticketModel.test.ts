import {
  claimTicketNotification,
  createTicket,
  deleteResolvedTicketAtomically,
  deleteTicketById,
  getTicketById,
  getUserContact,
  getUserDisplayName,
  listAllTickets,
  listTicketIdsByStatus,
  patchTicketRaisedByName,
  resolveOpenTicketAtomically,
  ticketIdExists,
  updateTicketFields,
  type AtomicTicketOutcome,
} from './ticketModel';
import type { TicketDocument } from '../types/ticket';

jest.mock('../config/firebase', () => {
  const collection = jest.fn();
  const doc = jest.fn();
  const runTransaction = jest.fn();
  return {
    getCanteenFirestore: () => ({ collection, doc, runTransaction }),
    ensureFirebaseAdminApp: jest.fn(() => 'admin-app'),
  };
});
jest.mock('firebase-admin/auth', () => ({
  getAuth: jest.fn(() => ({ getUser: jest.fn() })),
}));

import {
  ensureFirebaseAdminApp,
  getCanteenFirestore,
} from '../config/firebase';
import { getAuth } from 'firebase-admin/auth';

const mockCollection = jest.mocked(
  getCanteenFirestore().collection as jest.Mock,
);
const mockDoc = jest.mocked(getCanteenFirestore().doc as jest.Mock);
const mockRunTransaction = jest.mocked(
  getCanteenFirestore().runTransaction as jest.Mock,
);
const mockEnsureFirebaseAdminApp = jest.mocked(ensureFirebaseAdminApp);
const mockGetAuth = jest.mocked(getAuth);

const TICKET: TicketDocument = {
  ticketId: 'TKT-123456',
  uid: 'user-1',
  raisedByRole: 'user',
  raisedByName: 'Alex Johnson',
  title: 'AC leaking',
  location: 'Block B / Room 204',
  category: 'electrician',
  description: '',
  status: 'Resolved',
  createdAt: '2026-08-24T03:00:00.000Z',
  updatedAt: '2026-08-24T03:00:00.000Z',
};

function setupQuery(docs: unknown[]) {
  const where = jest.fn().mockReturnThis();
  const limit = jest.fn().mockReturnThis();
  const get = jest.fn().mockResolvedValue({
    empty: docs.length === 0,
    docs: docs.map((data) => ({ data: () => data })),
  });
  mockCollection.mockReturnValue({ where, limit, get } as never);
  return { where, limit, get };
}

describe('ticketModel', () => {
  beforeEach(() => {
    mockCollection.mockReset();
    mockDoc.mockReset();
    mockRunTransaction.mockReset();
    mockEnsureFirebaseAdminApp.mockReset();
    mockGetAuth.mockReset();
  });

  it('createTicket stores the document under its ticketId in tickets/', async () => {
    const set = jest.fn().mockResolvedValue(undefined);
    const doc = jest.fn(() => ({ set }));
    mockCollection.mockReturnValue({ doc } as never);

    await createTicket(TICKET);

    expect(mockCollection).toHaveBeenCalledWith('tickets');
    expect(doc).toHaveBeenCalledWith('TKT-123456');
    expect(set).toHaveBeenCalledWith(TICKET);
  });

  it('deleteTicketById deletes the document under its ticketId', async () => {
    const deleteFn = jest.fn().mockResolvedValue(undefined);
    const doc = jest.fn(() => ({ delete: deleteFn }));
    mockCollection.mockReturnValue({ doc } as never);

    await deleteTicketById('TKT-123456');

    expect(doc).toHaveBeenCalledWith('TKT-123456');
    expect(deleteFn).toHaveBeenCalledTimes(1);
  });

  it('getTicketById returns the document when it exists', async () => {
    const get = jest
      .fn()
      .mockResolvedValue({ exists: true, data: () => TICKET });
    const doc = jest.fn(() => ({ get }));
    mockCollection.mockReturnValue({ doc } as never);

    await expect(getTicketById('TKT-123456')).resolves.toEqual(TICKET);
    expect(doc).toHaveBeenCalledWith('TKT-123456');
  });

  it('getTicketById returns null for a missing document', async () => {
    const get = jest.fn().mockResolvedValue({ exists: false });
    const doc = jest.fn(() => ({ get }));
    mockCollection.mockReturnValue({ doc } as never);

    await expect(getTicketById('TKT-000000')).resolves.toBeNull();
  });

  it('listAllTickets maps every document in the snapshot', async () => {
    const get = jest.fn().mockResolvedValue({ docs: [{ data: () => TICKET }] });
    mockCollection.mockReturnValue({ get } as never);

    await expect(listAllTickets()).resolves.toEqual([TICKET]);
  });

  it('updateTicketFields patches the fields and bumps updatedAt', async () => {
    const update = jest.fn().mockResolvedValue(undefined);
    const doc = jest.fn(() => ({ update }));
    mockCollection.mockReturnValue({ doc } as never);

    await updateTicketFields('TKT-123456', {
      title: 'New title',
      description: 'Fixed now',
    });

    expect(update).toHaveBeenCalledWith({
      title: 'New title',
      description: 'Fixed now',
      updatedAt: expect.any(String),
    });
  });

  it('patchTicketRaisedByName backfills the display name', async () => {
    const update = jest.fn().mockResolvedValue(undefined);
    const doc = jest.fn(() => ({ update }));
    mockCollection.mockReturnValue({ doc } as never);

    await patchTicketRaisedByName('TKT-123456', 'Uma Gudhe');

    expect(update).toHaveBeenCalledWith({ raisedByName: 'Uma Gudhe' });
  });

  it('listTicketIdsByStatus queries by status and extracts ticket ids', async () => {
    const where = jest.fn().mockReturnThis();
    const get = jest.fn().mockResolvedValue({
      docs: [
        { data: () => ({ ticketId: 'TKT-1' }) },
        { data: () => ({ ticketId: 'TKT-2' }) },
      ],
    });
    mockCollection.mockReturnValue({ where, get } as never);

    await expect(listTicketIdsByStatus('Resolved')).resolves.toEqual([
      'TKT-1',
      'TKT-2',
    ]);
    expect(where).toHaveBeenCalledWith('status', '==', 'Resolved');
  });

  it('getUserContact falls back to the auth display name when the profile has none', async () => {
    const mockGetUser = jest
      .fn()
      .mockResolvedValue({ displayName: '  Surya Rao  ' });
    mockGetAuth.mockReturnValue({ getUser: mockGetUser } as never);
    mockDoc.mockReturnValue({
      get: jest.fn().mockResolvedValue({ get: () => '' }),
    } as never);

    await expect(getUserContact('user-5')).resolves.toEqual({
      name: 'Surya Rao',
    });
    expect(mockEnsureFirebaseAdminApp).toHaveBeenCalled();
    expect(mockGetUser).toHaveBeenCalledWith('user-5');
  });

  it('getUserContact falls back to the auth email local part', async () => {
    const mockGetUser = jest
      .fn()
      .mockResolvedValue({ displayName: '', email: 'surya@example.com' });
    mockGetAuth.mockReturnValue({ getUser: mockGetUser } as never);
    mockDoc.mockReturnValue({
      get: jest.fn().mockResolvedValue({ get: () => '' }),
    } as never);

    await expect(getUserContact('user-6')).resolves.toEqual({
      name: 'surya',
    });
  });

  it('getUserContact swallows auth lookup failures', async () => {
    const mockGetUser = jest.fn().mockRejectedValue(new Error('auth down'));
    mockGetAuth.mockReturnValue({ getUser: mockGetUser } as never);
    mockDoc.mockReturnValue({
      get: jest.fn().mockResolvedValue({ get: () => '' }),
    } as never);

    await expect(getUserContact('user-7')).resolves.toEqual({});
  });

  it('ticketIdExists queries the canteen tickets collection', async () => {
    const query = setupQuery([TICKET]);

    expect(await ticketIdExists('TKT-123456')).toBe(true);
    expect(query.where).toHaveBeenCalledWith('ticketId', '==', 'TKT-123456');

    setupQuery([]);
    expect(await ticketIdExists('TKT-999999')).toBe(false);
  });

  it('getUserDisplayName trims the stored full name and falls back', async () => {
    const get = jest.fn().mockResolvedValue({ get: () => '  Alex Johnson  ' });
    mockDoc.mockReturnValue({ get } as never);

    expect(await getUserDisplayName('user-1')).toBe('Alex Johnson');
    expect(mockDoc).toHaveBeenCalledWith('users/user-1');

    mockDoc.mockReturnValue({
      get: jest.fn().mockResolvedValue({ get: () => '' }),
    } as never);
    expect(await getUserDisplayName('user-2')).toBe('Unknown member');

    // Falls back to email local-part when fullName is empty
    mockDoc.mockReturnValue({
      get: jest.fn().mockResolvedValue({
        get: (field: string) => (field === 'email' ? 'ravi@example.com' : ''),
      }),
    } as never);
    expect(await getUserDisplayName('user-3')).toBe('ravi');
  });

  it('getUserContact returns name and phone in a single read', async () => {
    mockDoc.mockReturnValue({
      get: jest.fn().mockResolvedValue({
        get: (field: string) =>
          field === 'fullName'
            ? '  UMA MAHESWARI GUDE '
            : field === 'phoneNumber'
              ? ' +91 8123674699 '
              : '',
      }),
    } as never);

    expect(await getUserContact('user-4')).toEqual({
      name: 'UMA MAHESWARI GUDE',
      phone: '+918123674699',
    });
  });

  describe('transactional guards', () => {
    function transactionOver(document: { data: () => TicketDocument } | null) {
      // The model resolves ticket refs through the shared collection handle;
      // the mocked transaction ignores them, so a stub suffices.
      mockCollection.mockReturnValue({
        doc: () => ({}) as never,
      } as never);
      const update = jest.fn();
      const deleteFn = jest.fn();
      const snapshot = document
        ? { exists: true, ...document }
        : { exists: false };
      const tx = {
        get: jest.fn().mockResolvedValue(snapshot),
        update,
        delete: deleteFn,
      };
      mockRunTransaction.mockImplementation(async (fn) => fn(tx as never));
      return { tx, update, deleteFn };
    }

    it('resolveOpenTicketAtomically flips only an Open ticket', async () => {
      const open = { ...TICKET, status: 'Open' as const };
      const { update } = transactionOver({ data: () => open });

      const outcome: AtomicTicketOutcome =
        await resolveOpenTicketAtomically('TKT-123456');

      expect(outcome).toMatchObject({ kind: 'applied' });
      expect(update).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ status: 'Resolved' }),
      );
    });

    it('resolveOpenTicketAtomically reports wrong-status without writing', async () => {
      const { update } = transactionOver({ data: () => TICKET });

      const outcome = await resolveOpenTicketAtomically('TKT-123456');

      expect(outcome).toStrictEqual({
        kind: 'wrong-status',
        status: 'Resolved',
      });
      expect(update).not.toHaveBeenCalled();
    });

    it('resolveOpenTicketAtomically reports missing without writing', async () => {
      const { update } = transactionOver(null);

      const outcome = await resolveOpenTicketAtomically('TKT-000000');

      expect(outcome).toStrictEqual({ kind: 'missing' });
      expect(update).not.toHaveBeenCalled();
    });

    it('deleteResolvedTicketAtomically deletes only still-resolved tickets', async () => {
      const resolved = transactionOver({ data: () => TICKET });
      await expect(deleteResolvedTicketAtomically('TKT-123456')).resolves.toBe(
        true,
      );
      expect(resolved.deleteFn).toHaveBeenCalledTimes(1);

      const reopened = transactionOver({
        data: () => ({ ...TICKET, status: 'Open' }),
      });
      await expect(deleteResolvedTicketAtomically('TKT-123456')).resolves.toBe(
        false,
      );
      expect(reopened.deleteFn).not.toHaveBeenCalled();

      const missing = transactionOver(null);
      await expect(deleteResolvedTicketAtomically('TKT-123456')).resolves.toBe(
        false,
      );
      expect(missing.deleteFn).not.toHaveBeenCalled();
    });

    it('claimTicketNotification claims once and is a no-op when already sent', async () => {
      const fresh = transactionOver({ data: () => TICKET });
      await expect(claimTicketNotification('TKT-123456')).resolves.toBe(true);
      expect(fresh.update).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          notificationSent: true,
          notifiedAt: expect.any(String),
        }),
      );

      const alreadySent = transactionOver({
        data: () => ({ ...TICKET, notificationSent: true }),
      });
      await expect(claimTicketNotification('TKT-123456')).resolves.toBe(false);
      expect(alreadySent.update).not.toHaveBeenCalled();

      const missing = transactionOver(null);
      await expect(claimTicketNotification('TKT-123456')).resolves.toBe(false);
      expect(missing.update).not.toHaveBeenCalled();
    });
  });
});
