import {
  claimTicketNotification,
  createTicket,
  deleteResolvedTicketAtomically,
  deleteTicketById,
  getUserContact,
  getUserDisplayName,
  listTicketsByUid,
  resolveOpenTicketAtomically,
  ticketIdExists,
  type AtomicTicketOutcome,
} from './ticketModel';
import type { TicketDocument } from '../types/ticket';

jest.mock('../config/firebase', () => {
  const collection = jest.fn();
  const doc = jest.fn();
  const runTransaction = jest.fn();
  return { getCanteenFirestore: () => ({ collection, doc, runTransaction }) };
});

import { getCanteenFirestore } from '../config/firebase';

const mockCollection = jest.mocked(
  getCanteenFirestore().collection as jest.Mock,
);
const mockDoc = jest.mocked(getCanteenFirestore().doc as jest.Mock);
const mockRunTransaction = jest.mocked(
  getCanteenFirestore().runTransaction as jest.Mock,
);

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

  it('ticketIdExists queries the canteen tickets collection', async () => {
    const query = setupQuery([TICKET]);

    expect(await ticketIdExists('TKT-123456')).toBe(true);
    expect(query.where).toHaveBeenCalledWith('ticketId', '==', 'TKT-123456');

    setupQuery([]);
    expect(await ticketIdExists('TKT-999999')).toBe(false);
  });

  it('listTicketsByUid reads every ticket owned by the uid', async () => {
    const query = setupQuery([TICKET]);

    expect(await listTicketsByUid('user-1')).toStrictEqual([TICKET]);
    expect(query.where).toHaveBeenCalledWith('uid', '==', 'user-1');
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
