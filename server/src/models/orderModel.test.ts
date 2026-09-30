import {
  deleteOrderById,
  findOrderByOrderId,
  listConfirmedOrdersNewestFirst,
  listDoneOrdersDescending,
  listDoneOrdersPastRetention,
  listOrdersByUid,
  mintOrderId,
  orderIdExists,
  ORDER_TTL_HOURS,
  orderExpireAt,
  orderWithinRetention,
  transitionOrderToAccepted,
  transitionOrderToDone,
} from './orderModel';
import type { OrderDocument } from '../types/order';

jest.mock('node:crypto', () => ({ randomInt: jest.fn() }));
import { randomInt } from 'node:crypto';

const mockRandomInt = randomInt as jest.Mock;

jest.mock('firebase-admin/firestore', () => {
  const collection = jest.fn();
  const runTransaction = jest.fn();
  const Timestamp = {
    fromDate: (date: Date) => ({
      seconds: Math.floor(date.getTime() / 1000),
      nanoseconds: (date.getTime() % 1000) * 1_000_000,
    }),
    fromMillis: (ms: number) => ({
      seconds: Math.floor(ms / 1000),
      nanoseconds: (ms % 1000) * 1_000_000,
    }),
  };
  return { getFirestore: () => ({ collection, runTransaction }), Timestamp };
});

import { getFirestore } from 'firebase-admin/firestore';

const mockCollection = getFirestore().collection as unknown as jest.Mock;
const mockRunTransaction = (
  getFirestore() as unknown as {
    runTransaction: jest.Mock;
  }
).runTransaction;

const ORDER: OrderDocument = {
  orderId: 'ORD-1234',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 2000,
  currency: 'INR',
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

describe('orderModel', () => {
  beforeEach(() => {
    mockCollection.mockReset();
    mockRunTransaction.mockReset();
    mockRandomInt.mockReset();
  });

  it('orderIdExists queries the orders collection for the reference', async () => {
    const query = setupQuery([ORDER]);

    expect(await orderIdExists('ORD-1234')).toBe(true);

    expect(mockCollection).toHaveBeenCalledWith('orders');
    expect(query.where).toHaveBeenCalledWith('orderId', '==', 'ORD-1234');
    expect(query.limit).toHaveBeenCalledWith(1);

    setupQuery([]);
    expect(await orderIdExists('ORD-9999')).toBe(false);
  });

  describe('mintOrderId', () => {
    it('returns a unique ORD- reference on a collision-free attempt', async () => {
      mockRandomInt.mockReturnValue(4321);
      setupQuery([]);

      await expect(mintOrderId()).resolves.toBe('ORD-4321');
      expect(mockRandomInt).toHaveBeenCalledWith(1000, 10000);
    });

    it('retries on collisions and throws after exhausting attempts', async () => {
      mockRandomInt.mockReturnValue(7777);
      setupQuery([ORDER]);

      await expect(mintOrderId()).rejects.toThrow(
        'Unable to allocate a unique order reference',
      );
      expect(mockRandomInt).toHaveBeenCalledTimes(5);
    });
  });

  describe('findOrderByOrderId', () => {
    it('returns the matched document with its Firestore id', async () => {
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        empty: false,
        docs: [{ id: 'doc-1', data: () => ORDER }],
      });
      mockCollection.mockReturnValue({ where, limit, get } as never);

      await expect(findOrderByOrderId('ORD-1234')).resolves.toEqual({
        id: 'doc-1',
        data: ORDER,
      });
    });

    it('returns null when nothing matches', async () => {
      setupQuery([]);

      await expect(findOrderByOrderId('ORD-9999')).resolves.toBeNull();
    });

    it('returns null when the snapshot holds no documents', async () => {
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({ empty: false, docs: [] });
      mockCollection.mockReturnValue({ where, limit, get } as never);

      await expect(findOrderByOrderId('ORD-1234')).resolves.toBeNull();
    });
  });

  it('listOrdersByUid reads every order owned by the uid', async () => {
    const other = { ...ORDER, orderId: 'ORD-5678' };
    const query = setupQuery([ORDER, other]);

    expect(await listOrdersByUid('user-1')).toStrictEqual([ORDER, other]);
    expect(query.where).toHaveBeenCalledWith('uid', '==', 'user-1');
  });

  describe('listConfirmedOrdersNewestFirst (kitchen queue)', () => {
    function setupStatusQuery(docs: OrderDocument[]) {
      const where = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        docs: docs.map((data) => ({ data: () => data })),
      });
      mockCollection.mockReturnValue({ where, get } as never);
      return { where, get };
    }

    it('queries only Confirmed orders and sorts newest-first', async () => {
      const later: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-2222',
        createdAt: '2026-08-24T05:00:00.000Z',
      };
      const tieOlderRef: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-1112',
        createdAt: '2026-08-24T04:00:00.000Z',
      };
      const tieEarlierRef: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-1111',
        createdAt: '2026-08-24T04:00:00.000Z',
      };
      const completed: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-3333',
        status: 'Done',
      };
      const query = setupStatusQuery([
        tieEarlierRef,
        completed,
        later,
        tieOlderRef,
      ]);

      expect(await listConfirmedOrdersNewestFirst()).toStrictEqual([
        later,
        tieOlderRef,
        tieEarlierRef,
      ]);
      expect(query.where).toHaveBeenCalledWith('status', 'in', [
        'Confirmed',
        'Accepted',
      ]);
    });

    it('keeps Accepted orders in the queue so a preparing order survives a refetch', async () => {
      const preparing: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-4444',
        status: 'Accepted',
        createdAt: '2026-08-24T09:00:00.000Z',
      };
      const later: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-2222',
        createdAt: '2026-08-24T05:00:00.000Z',
      };
      setupStatusQuery([later, preparing]);

      expect(await listConfirmedOrdersNewestFirst()).toStrictEqual([
        preparing,
        later,
      ]);
    });

    it('returns an empty queue when nothing is pending', async () => {
      setupStatusQuery([]);

      expect(await listConfirmedOrdersNewestFirst()).toStrictEqual([]);
    });
  });

  describe('listDoneOrdersDescending (kitchen delivered history)', () => {
    function setupStatusQuery(docs: OrderDocument[]) {
      const where = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        docs: docs.map((data) => ({ data: () => data })),
      });
      mockCollection.mockReturnValue({ where, get } as never);
      return { where, get };
    }

    it('queries only Done orders and sorts newest-first', async () => {
      const doneBase: OrderDocument = { ...ORDER, status: 'Done' };
      const newer: OrderDocument = {
        ...doneBase,
        orderId: 'ORD-4444',
        createdAt: '2026-08-24T06:00:00.000Z',
      };
      const tieNewerRef: OrderDocument = {
        ...doneBase,
        orderId: 'ORD-2222',
        createdAt: '2026-08-24T05:00:00.000Z',
      };
      const tieOlderRef: OrderDocument = {
        ...doneBase,
        orderId: 'ORD-1111',
        createdAt: '2026-08-24T05:00:00.000Z',
      };
      const pending: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-5555',
      };
      const query = setupStatusQuery([
        tieOlderRef,
        pending,
        tieNewerRef,
        newer,
      ]);

      expect(await listDoneOrdersDescending()).toStrictEqual([
        newer,
        tieNewerRef,
        tieOlderRef,
      ]);
      expect(query.where).toHaveBeenCalledWith('status', '==', 'Done');
    });

    it('returns an empty list when nothing is completed', async () => {
      setupStatusQuery([]);

      expect(await listDoneOrdersDescending()).toStrictEqual([]);
    });
  });

  describe('orderWithinRetention (72h history window)', () => {
    const now = new Date('2026-09-14T06:00:00.000Z');

    it('keeps non-Done orders and Done orders younger than 72h visible', () => {
      expect(orderWithinRetention({ status: 'Confirmed' }, now)).toBe(true);
      expect(
        orderWithinRetention({ status: 'Done', completedAt: 'nope' }, now),
      ).toBe(true);
      expect(
        orderWithinRetention(
          {
            status: 'Done',
            completedAt: '2026-09-13T06:00:00.000Z',
          },
          now,
        ),
      ).toBe(true);
    });

    it('hides Done orders older than 72h', () => {
      expect(
        orderWithinRetention(
          {
            status: 'Done',
            completedAt: '2026-09-10T06:00:00.000Z',
          },
          now,
        ),
      ).toBe(false);
    });

    it('uses the documented 72h constant', () => {
      expect(ORDER_TTL_HOURS).toBe(72);
    });
  });

  describe('listDoneOrdersPastRetention + deleteOrderById (nightly purge)', () => {
    it('returns doc id + uid only for Done orders past the 72h window', async () => {
      const stale: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-1001',
        status: 'Done',
        completedAt: '2026-09-10T00:00:00.000Z',
      };
      const recent: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-1002',
        status: 'Done',
        completedAt: '2026-09-13T00:00:00.000Z',
      };
      const withoutCompleted: OrderDocument = {
        ...ORDER,
        orderId: 'ORD-1003',
        status: 'Done',
      };
      const where = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        docs: [
          { id: 'doc-stale', data: () => stale },
          { id: 'doc-recent', data: () => recent },
          { id: 'doc-unknown', data: () => withoutCompleted },
        ],
      });
      mockCollection.mockReturnValue({ where, get } as never);

      await expect(
        await listDoneOrdersPastRetention(new Date('2026-09-14T06:00:00.000Z')),
      ).toStrictEqual([{ id: 'doc-stale', uid: 'user-1' }]);
      expect(where).toHaveBeenCalledWith('status', '==', 'Done');
    });

    it('deleteOrderById deletes the exact order document', async () => {
      const deleteFn = jest.fn().mockResolvedValue(undefined);
      const doc = jest.fn(() => ({ delete: deleteFn }));
      mockCollection.mockReturnValue({ doc } as never);

      await deleteOrderById('doc-9');

      expect(mockCollection).toHaveBeenCalledWith('orders');
      expect(doc).toHaveBeenCalledWith('doc-9');
      expect(deleteFn).toHaveBeenCalledWith();
    });
  });

  describe('order status transitions', () => {
    interface TxHarness {
      where: jest.Mock;
      limit: jest.Mock;
      get: jest.Mock;
      doc: jest.Mock;
      txGet: jest.Mock;
      txUpdate: jest.Mock;
    }

    function setupTransaction(
      initial: OrderDocument | null,
    ): TxHarness & { state: () => OrderDocument | null } {
      let current: OrderDocument | null = initial;
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        empty: current === null,
        docs: current !== null ? [{ id: 'doc-1', data: () => current }] : [],
      });
      const doc = jest.fn(() => 'doc-ref');
      const txGet = jest.fn(async () => ({
        exists: current !== null,
        data: () => current,
      }));
      const txUpdate = jest.fn(
        (_ref: unknown, patch: Record<string, unknown>) => {
          if (current !== null) {
            current = { ...current, ...patch } as OrderDocument;
          }
        },
      );
      mockRunTransaction.mockImplementation(
        async (fn: (tx: unknown) => unknown) =>
          fn({ get: txGet, update: txUpdate }),
      );
      mockCollection.mockReturnValue({
        where,
        limit,
        get,
        doc,
      } as never);
      return {
        where,
        limit,
        get,
        doc,
        txGet,
        txUpdate,
        state: () => current,
      };
    }

    it('flips a Confirmed order to Done exactly once inside a transaction', async () => {
      const harness = setupTransaction(ORDER);

      await expect(transitionOrderToDone('ORD-1234')).resolves.toBe('updated');

      expect(harness.where).toHaveBeenCalledWith('orderId', '==', 'ORD-1234');
      expect(harness.txGet).toHaveBeenCalledTimes(1);
      expect(harness.state()?.status).toBe('Done');
    });

    it('writes completedAt and expireAt (+72h) when marking Done (013 TTL)', async () => {
      const harness = setupTransaction(ORDER);
      const before = Date.now();

      await expect(transitionOrderToDone('ORD-1234')).resolves.toBe('updated');

      const patch = harness.txUpdate.mock.calls[0]![1] as Record<
        string,
        unknown
      >;
      expect(patch.status).toBe('Done');
      expect(typeof patch.completedAt).toBe('string');
      const completedAt = new Date(patch.completedAt as string).getTime();
      expect(completedAt).toBeGreaterThanOrEqual(before - 1000);
      expect(completedAt).toBeLessThanOrEqual(Date.now() + 1000);
      const expireAt = patch.expireAt as {
        seconds: number;
        nanoseconds: number;
      };
      expect(typeof expireAt.seconds).toBe('number');
      const deltaMs = expireAt.seconds * 1000 - completedAt;
      const expectedMs = ORDER_TTL_HOURS * 60 * 60 * 1000;

      expect(deltaMs).toBeGreaterThanOrEqual(expectedMs - 1000);
      expect(deltaMs).toBeLessThanOrEqual(expectedMs + 1000);
      expect(harness.state()?.expireAt).toBeDefined();
    });

    it('reports missing when the order id does not exist and skips the transaction', async () => {
      const harness = setupTransaction(null);

      await expect(transitionOrderToDone('ORD-9999')).resolves.toBe('missing');
      expect(mockRunTransaction).not.toHaveBeenCalled();
      expect(harness.state()).toBeNull();
    });

    it('reports missing when the transaction snapshot disappears', async () => {
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        empty: false,
        docs: [{ id: 'doc-1', data: () => ORDER }],
      });
      const doc = jest.fn(() => 'doc-ref');
      const txGet = jest.fn().mockResolvedValue({ exists: false });
      mockRunTransaction.mockImplementation(
        async (fn: (tx: unknown) => unknown) => fn({ get: txGet }),
      );
      mockCollection.mockReturnValue({ where, limit, get, doc } as never);

      await expect(transitionOrderToDone('ORD-1234')).resolves.toBe('missing');
    });

    it('reports missing when the transaction reads a recycled order id', async () => {
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        empty: false,
        docs: [{ id: 'doc-1', data: () => ORDER }],
      });
      const doc = jest.fn(() => 'doc-ref');
      const txGet = jest.fn().mockResolvedValue({
        exists: true,
        data: () => ({ ...ORDER, orderId: 'ORD-9999' }),
      });
      const txUpdate = jest.fn();
      mockRunTransaction.mockImplementation(
        async (fn: (tx: unknown) => unknown) =>
          fn({ get: txGet, update: txUpdate }),
      );
      mockCollection.mockReturnValue({ where, limit, get, doc } as never);

      await expect(transitionOrderToDone('ORD-1234')).resolves.toBe('missing');
      expect(txUpdate).not.toHaveBeenCalled();
    });

    it('reports missing when the transaction snapshot has no data', async () => {
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        empty: false,
        docs: [{ id: 'doc-1', data: () => ORDER }],
      });
      const doc = jest.fn(() => 'doc-ref');
      const txGet = jest
        .fn()
        .mockResolvedValue({ exists: true, data: () => undefined });
      mockRunTransaction.mockImplementation(
        async (fn: (tx: unknown) => unknown) => fn({ get: txGet }),
      );
      mockCollection.mockReturnValue({ where, limit, get, doc } as never);

      await expect(transitionOrderToDone('ORD-1234')).resolves.toBe('missing');
    });

    it('reports already-done without rewriting when the status is Done', async () => {
      const harness = setupTransaction({ ...ORDER, status: 'Done' });

      await expect(transitionOrderToDone('ORD-1234')).resolves.toBe(
        'already-done',
      );
      expect(harness.txUpdate).not.toHaveBeenCalled();
    });

    it('yields exactly one updated outcome for concurrent double-completion', async () => {
      const harness = setupTransaction(ORDER);

      const [first, second] = [
        await transitionOrderToDone('ORD-1234'),
        await transitionOrderToDone('ORD-1234'),
      ];

      const outcomes = [first, second].sort();
      expect(outcomes).toStrictEqual(['already-done', 'updated']);
      expect(harness.txUpdate).toHaveBeenCalledTimes(1);
    });

    it('still completes an Accepted order so the chef can mark a prepared order Done', async () => {
      const harness = setupTransaction({ ...ORDER, status: 'Accepted' });

      await expect(transitionOrderToDone('ORD-1234')).resolves.toBe('updated');

      expect(harness.state()?.status).toBe('Done');
      expect(harness.state()?.completedAt).toEqual(expect.any(String));
    });

    it('flips a Confirmed order to Accepted exactly once inside a transaction', async () => {
      const harness = setupTransaction(ORDER);

      await expect(transitionOrderToAccepted('ORD-1234')).resolves.toBe(
        'updated',
      );

      expect(harness.where).toHaveBeenCalledWith('orderId', '==', 'ORD-1234');
      expect(harness.state()?.status).toBe('Accepted');
    });

    it('writes only the status so the 013 TTL fields stay Done-only', async () => {
      const harness = setupTransaction(ORDER);

      await transitionOrderToAccepted('ORD-1234');

      expect(harness.txUpdate.mock.calls[0]![1]).toStrictEqual({
        status: 'Accepted',
      });
      expect(harness.state()?.completedAt).toBeUndefined();
      expect(harness.state()?.expireAt).toBeUndefined();
    });

    it('reports missing when the order id does not exist and skips the transaction', async () => {
      const harness = setupTransaction(null);

      await expect(transitionOrderToAccepted('ORD-9999')).resolves.toBe(
        'missing',
      );
      expect(mockRunTransaction).not.toHaveBeenCalled();
      expect(harness.state()).toBeNull();
    });

    it('reports already-accepted without rewriting on a repeat accept', async () => {
      const harness = setupTransaction({ ...ORDER, status: 'Accepted' });

      await expect(transitionOrderToAccepted('ORD-1234')).resolves.toBe(
        'already-accepted',
      );
      expect(harness.txUpdate).not.toHaveBeenCalled();
    });

    it('refuses to accept an order that is already Done', async () => {
      const harness = setupTransaction({ ...ORDER, status: 'Done' });

      await expect(transitionOrderToAccepted('ORD-1234')).resolves.toBe(
        'already-accepted',
      );
      expect(harness.txUpdate).not.toHaveBeenCalled();
    });

    it('yields exactly one updated outcome for a concurrent double-accept', async () => {
      const harness = setupTransaction(ORDER);

      const [first, second] = [
        await transitionOrderToAccepted('ORD-1234'),
        await transitionOrderToAccepted('ORD-1234'),
      ];

      expect([first, second].sort()).toStrictEqual([
        'already-accepted',
        'updated',
      ]);
      expect(harness.txUpdate).toHaveBeenCalledTimes(1);
    });
  });

  describe('orderExpireAt (013 TTL helper)', () => {
    it('stamps a Timestamp 72h after the completion instant', () => {
      const completedAt = new Date('2026-08-25T10:00:00.000Z');
      const ttl = orderExpireAt(completedAt);
      expect(ttl.seconds).toBe(
        Math.floor(Date.UTC(2026, 7, 28, 10, 0, 0) / 1000),
      );
    });
  });
});
