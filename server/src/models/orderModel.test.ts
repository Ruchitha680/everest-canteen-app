import {
  claimOrderPlacedNotification,
  claimOrderRefundAttempt,
  claimChefOrderReminder,
  deleteOrderById,
  findOrderByOrderId,
  listDoneOrdersDescending,
  listDoneOrdersPastRetention,
  listKitchenOrdersNewestFirst,
  listOrdersAwaitingRefund,
  listProcessedRefundsMissingBankReference,
  listOrdersByUid,
  hasOngoingOrders,
  CANCELLED_ORDER_REFUND_TTL_DAYS,
  cancelledOrderRefundExpireAt,
  markOrderRefundByPaymentId,
  markOrderRefundFailed,
  markOrderRefundProcessed,
  markOrderRefundSkipped,
  mintOrderId,
  orderIdExists,
  ORDER_TTL_HOURS,
  orderExpireAt,
  orderWithinRetention,
  transitionOrderToAccepted,
  transitionOrderToCancelled,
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
 
    it('flips an Accepted order to Done exactly once inside a transaction', async () => {
      const harness = setupTransaction({ ...ORDER, status: 'Accepted' });
 
      await expect(transitionOrderToDone('ORD-1234')).resolves.toBe('updated');
 
      expect(harness.where).toHaveBeenCalledWith('orderId', '==', 'ORD-1234');
      expect(harness.txGet).toHaveBeenCalledTimes(1);
      expect(harness.state()?.status).toBe('Done');
    });
 
    it.each(['Confirmed', 'Cancelled'] as const)(
      'refuses to complete a %s order (016: only Accepted may be completed)',
      async (status) => {
        const harness = setupTransaction({ ...ORDER, status });
 
        await expect(transitionOrderToDone('ORD-1234')).resolves.toBe(
          'conflict',
        );
        expect(harness.txUpdate).not.toHaveBeenCalled();
        expect(harness.state()?.status).toBe(status);
      },
    );
 
    it('writes completedAt and expireAt (+72h) when marking Done (013 TTL)', async () => {
      const harness = setupTransaction({ ...ORDER, status: 'Accepted' });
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
      const harness = setupTransaction({ ...ORDER, status: 'Accepted' });
 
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
 
    it('yields exactly one updated outcome for a concurrent double-accept', async () => {
      const harness = setupTransaction(ORDER);
 
      const [first, second] = [
        await transitionOrderToAccepted('ORD-1234'),
        await transitionOrderToAccepted('ORD-1234'),
      ];
 
      expect([first, second].sort()).toStrictEqual(['conflict', 'updated']);
      expect(harness.txUpdate).toHaveBeenCalledTimes(1);
    });
 
    it('claims the order-placed notification only once', async () => {
      const harness = setupTransaction(ORDER);
 
      await expect(claimOrderPlacedNotification('ORD-1234')).resolves.toBe(
        'claimed',
      );
      await expect(claimOrderPlacedNotification('ORD-1234')).resolves.toBe(
        'not-eligible',
      );
 
      expect(harness.state()?.userNotifiedAt).toEqual(expect.any(String));
      expect(harness.txUpdate).toHaveBeenCalledTimes(1);
    });
 
    it('reports missing when claiming the order-placed notification for an unknown order', async () => {
      const harness = setupTransaction(null);
 
      await expect(claimOrderPlacedNotification('ORD-9999')).resolves.toBe(
        'missing',
      );
      expect(harness.txUpdate).not.toHaveBeenCalled();
    });
 
    it('claims a chef reminder only once while the order is Confirmed', async () => {
      const harness = setupTransaction(ORDER);
 
      await expect(claimChefOrderReminder('ORD-1234')).resolves.toBe('claimed');
      await expect(claimChefOrderReminder('ORD-1234')).resolves.toBe(
        'not-eligible',
      );
 
      expect(harness.state()?.chefReminderSentAt).toEqual(expect.any(String));
      expect(harness.txUpdate).toHaveBeenCalledTimes(1);
    });
 
    it.each(['Accepted', 'Cancelled'] as const)(
      'does not claim a reminder for a %s order',
      async (status) => {
        const harness = setupTransaction({ ...ORDER, status });
 
        await expect(claimChefOrderReminder('ORD-1234')).resolves.toBe(
          'not-eligible',
        );
        expect(harness.txUpdate).not.toHaveBeenCalled();
      },
    );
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
 
  describe('cancelledOrderRefundExpireAt (refund TTL helper)', () => {
    it('stamps a Timestamp 15 days after the refund processing instant', () => {
      const processedAt = new Date('2026-08-25T10:00:00.000Z');
      const ttl = cancelledOrderRefundExpireAt(processedAt);
      expect(CANCELLED_ORDER_REFUND_TTL_DAYS).toBe(15);
      expect(ttl.seconds).toBe(
        Math.floor(Date.UTC(2026, 8, 9, 10, 0, 0) / 1000),
      );
    });
  });
 
  describe('016 refund-aware order transitions', () => {
    interface TxHarness {
      where: jest.Mock;
      limit: jest.Mock;
      get: jest.Mock;
      doc: jest.Mock;
      update: jest.Mock;
      txGet: jest.Mock;
      txUpdate: jest.Mock;
      state: () => OrderDocument | null;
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
      const update = jest.fn((patch: Record<string, unknown>) => {
        if (current !== null) {
          current = { ...current, ...patch } as OrderDocument;
        }
      });
      const doc = jest.fn(() => ({ id: 'doc-1', update }));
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
        update,
        txGet,
        txUpdate,
        state: () => current,
      };
    }
 
    function setupDocUpdate(order: OrderDocument | null): {
      update: jest.Mock;
      doc: jest.Mock;
    } {
      const update = jest.fn().mockResolvedValue(undefined);
      const doc = jest.fn(() => ({ id: 'doc-1', update }));
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        empty: order === null,
        docs: order !== null ? [{ id: 'doc-1', data: () => order }] : [],
      });
      mockCollection.mockReturnValue({ where, limit, get, doc } as never);
      return { update, doc };
    }
 
    describe('transitionOrderToAccepted', () => {
      it('moves a Confirmed order to Accepted', async () => {
        const harness = setupTransaction(ORDER);
 
        await expect(transitionOrderToAccepted('ORD-1234')).resolves.toBe(
          'updated',
        );
        expect(harness.state()?.status).toBe('Accepted');
      });
 
      it('reports conflict for an order that is not Confirmed', async () => {
        for (const status of ['Done', 'Cancelled', 'Accepted'] as const) {
          const harness = setupTransaction({ ...ORDER, status });
          await expect(transitionOrderToAccepted('ORD-1234')).resolves.toBe(
            'conflict',
          );
          expect(harness.txUpdate).not.toHaveBeenCalled();
        }
      });
 
      it('reports missing for an unknown order', async () => {
        setupTransaction(null);
        await expect(transitionOrderToAccepted('ORD-9999')).resolves.toBe(
          'missing',
        );
      });
    });
 
    describe('transitionOrderToCancelled (the refund gate)', () => {
      it('cancels a Confirmed order and queues the full refund atomically', async () => {
        const harness = setupTransaction({
          ...ORDER,
          razorpayPaymentId: 'pay_1',
        });
 
        await expect(
          transitionOrderToCancelled('ORD-1234', 'user'),
        ).resolves.toBe('updated');
 
        const patch = harness.txUpdate.mock.calls[0]![1] as Record<
          string,
          unknown
        >;
        expect(patch).toMatchObject({
          status: 'Cancelled',
          cancelledBy: 'user',
          refundStatus: 'pending',
          refundAmountPaise: ORDER.amountPaise,
          refundAttempts: 0,
        });
        expect(typeof patch.cancelledAt).toBe('string');
        expect(patch.refundRequestedAt).toBe(patch.cancelledAt);
      });
 
      it('records the chef as the cancelling actor', async () => {
        const harness = setupTransaction(ORDER);
 
        await expect(
          transitionOrderToCancelled('ORD-1234', 'chef'),
        ).resolves.toBe('updated');
 
        const patch = harness.txUpdate.mock.calls[0]![1] as Record<
          string,
          unknown
        >;
        expect(patch.cancelledBy).toBe('chef');
      });
 
      it('refuses to cancel an Accepted, Done, or already Cancelled order', async () => {
        for (const status of ['Accepted', 'Done'] as const) {
          const harness = setupTransaction({ ...ORDER, status });
          await expect(
            transitionOrderToCancelled('ORD-1234', 'user'),
          ).resolves.toBe('conflict');
          expect(harness.txUpdate).not.toHaveBeenCalled();
        }
 
        const cancelled = setupTransaction({ ...ORDER, status: 'Cancelled' });
        await expect(
          transitionOrderToCancelled('ORD-1234', 'user'),
        ).resolves.toBe('already-cancelled');
        expect(cancelled.txUpdate).not.toHaveBeenCalled();
      });
 
      it('issues a refund for exactly one of two concurrent cancels', async () => {
        const harness = setupTransaction(ORDER);
 
        const outcomes = [
          await transitionOrderToCancelled('ORD-1234', 'user'),
          await transitionOrderToCancelled('ORD-1234', 'chef'),
        ].sort();
 
        expect(outcomes).toStrictEqual(['already-cancelled', 'updated']);
        expect(harness.txUpdate).toHaveBeenCalledTimes(1);
      });
 
      it('reports missing for an unknown order', async () => {
        setupTransaction(null);
        await expect(
          transitionOrderToCancelled('ORD-9999', 'user'),
        ).resolves.toBe('missing');
      });
    });
 
    describe('refund state persistence', () => {
      it('markOrderRefundProcessed stamps the refund id and processed time', async () => {
        const { update } = setupDocUpdate({ ...ORDER, status: 'Cancelled' });
 
        await markOrderRefundProcessed('ORD-1234', 'rfnd_1');
 
        expect(update).toHaveBeenCalledWith(
          expect.objectContaining({
            refundStatus: 'processed',
            refundId: 'rfnd_1',
            expireAt: expect.any(Object),
          }),
        );
      });
 
      it('markOrderRefundProcessed omits the refund id when unknown', async () => {
        const { update } = setupDocUpdate({ ...ORDER, status: 'Cancelled' });
 
        await markOrderRefundProcessed('ORD-1234');
 
        const patch = update.mock.calls[0]![0] as Record<string, unknown>;
        expect(patch).not.toHaveProperty('refundId');
      });
 
      it('markOrderRefundProcessed sets a 15-day expireAt from the processed time', async () => {
        const { update } = setupDocUpdate({ ...ORDER, status: 'Cancelled' });
 
        await markOrderRefundProcessed('ORD-1234', 'rfnd_1');
 
        const patch = update.mock.calls[0]![0] as {
          refundProcessedAt: string;
          expireAt: { seconds: number };
        };
        const processedSeconds = Math.floor(
          Date.parse(patch.refundProcessedAt) / 1000,
        );
        expect(patch.expireAt.seconds - processedSeconds).toBe(
          CANCELLED_ORDER_REFUND_TTL_DAYS * 24 * 60 * 60,
        );
      });
 
      it('markOrderRefundProcessed does not set expireAt for a non-cancelled order', async () => {
        const { update } = setupDocUpdate(ORDER);
 
        await markOrderRefundProcessed('ORD-1234', 'rfnd_1');
 
        const patch = update.mock.calls[0]![0] as Record<string, unknown>;
        expect(patch).not.toHaveProperty('expireAt');
      });
 
      it('persists a pending provider refund as initiated without a processed time', async () => {
        const { update } = setupDocUpdate(ORDER);
 
        await markOrderRefundProcessed(
          'ORD-1234',
          'rfnd_pending',
          undefined,
          'pending',
        );
 
        const patch = update.mock.calls[0]![0] as Record<string, unknown>;
        expect(patch.refundStatus).toBe('pending');
        expect(patch).not.toHaveProperty('refundProcessedAt');
      });
 
      it('markOrderRefundFailed truncates a long provider error', async () => {
        const { update } = setupDocUpdate(ORDER);
 
        await markOrderRefundFailed('ORD-1234', 'x'.repeat(500));
 
        const patch = update.mock.calls[0]![0] as Record<string, unknown>;
        expect(patch.refundStatus).toBe('failed');
        expect(patch).not.toHaveProperty('expireAt');
        expect((patch.refundLastError as string).length).toBe(300);
      });
 
      it('markOrderRefundSkipped marks an unrefundable order as skipped', async () => {
        const { update } = setupDocUpdate(ORDER);
 
        await markOrderRefundSkipped('ORD-1234');
 
        expect(update).toHaveBeenCalledWith({ refundStatus: 'skipped' });
      });
 
      it('no-ops when the order to annotate does not exist', async () => {
        const { update } = setupDocUpdate(null);
 
        await markOrderRefundProcessed('ORD-9999', 'rfnd_1');
        await markOrderRefundFailed('ORD-9999', 'boom');
        await markOrderRefundSkipped('ORD-9999');
 
        expect(update).not.toHaveBeenCalled();
      });
 
      it('markOrderRefundByPaymentId reconciles a processed refund', async () => {
        const update = jest.fn();
        const entryRef = { update };
        const snapshot = {
          empty: false,
          docs: [
            {
              ref: entryRef,
              data: () => ({
                ...ORDER,
                status: 'Cancelled',
                refundStatus: 'pending',
              }),
            },
          ],
        };
        const where = jest.fn().mockReturnThis();
        const limit = jest.fn().mockReturnThis();
        const get = jest.fn().mockResolvedValue(snapshot);
        mockCollection.mockReturnValue({ where, limit, get } as never);
 
        await markOrderRefundByPaymentId(
          'pay_1',
          'processed',
          'rfnd_9',
          'UTR408712345678',
        );
 
        expect(where).toHaveBeenCalledWith('razorpayPaymentId', '==', 'pay_1');
        expect(update).toHaveBeenCalledWith(
          expect.objectContaining({
            refundStatus: 'processed',
            refundId: 'rfnd_9',
            expireAt: expect.any(Object),
            refundBankReferenceNumber: 'UTR408712345678',
          }),
        );
      });
 
      it('markOrderRefundByPaymentId sets a 15-day expireAt for a cancelled refund', async () => {
        const update = jest.fn();
        const where = jest.fn().mockReturnThis();
        const limit = jest.fn().mockReturnThis();
        const get = jest.fn().mockResolvedValue({
          empty: false,
          docs: [
            {
              ref: { update },
              data: () => ({
                ...ORDER,
                status: 'Cancelled',
                refundStatus: 'pending',
              }),
            },
          ],
        });
        mockCollection.mockReturnValue({ where, limit, get } as never);
 
        await markOrderRefundByPaymentId('pay_1', 'processed', 'rfnd_9');
 
        const patch = update.mock.calls[0]![0] as {
          refundProcessedAt: string;
          expireAt: { seconds: number };
        };
        const processedSeconds = Math.floor(
          Date.parse(patch.refundProcessedAt) / 1000,
        );
        expect(patch.expireAt.seconds - processedSeconds).toBe(
          CANCELLED_ORDER_REFUND_TTL_DAYS * 24 * 60 * 60,
        );
      });
 
      it('markOrderRefundByPaymentId backfills a late bank reference without resetting the retention clock', async () => {
        const update = jest.fn();
        const where = jest.fn().mockReturnThis();
        const limit = jest.fn().mockReturnThis();
        const get = jest.fn().mockResolvedValue({
          empty: false,
          docs: [
            {
              ref: { update },
              data: () => ({
                ...ORDER,
                status: 'Cancelled',
                refundStatus: 'processed',
                refundProcessedAt: '2026-08-25T10:00:00.000Z',
              }),
            },
          ],
        });
        mockCollection.mockReturnValue({ where, limit, get } as never);
 
        await markOrderRefundByPaymentId(
          'pay_1',
          'processed',
          'rfnd_9',
          'UTR408712345678',
        );
 
        expect(update).toHaveBeenCalledTimes(1);
        const patch = update.mock.calls[0]![0] as Record<string, unknown>;
        expect(patch).toStrictEqual({
          refundId: 'rfnd_9',
          refundBankReferenceNumber: 'UTR408712345678',
        });
        expect(patch).not.toHaveProperty('refundProcessedAt');
        expect(patch).not.toHaveProperty('expireAt');
      });
 
      it('markOrderRefundByPaymentId ignores a late failed event after processed', async () => {
        const update = jest.fn();
        const where = jest.fn().mockReturnThis();
        const limit = jest.fn().mockReturnThis();
        const get = jest.fn().mockResolvedValue({
          empty: false,
          docs: [
            {
              ref: { update },
              data: () => ({
                ...ORDER,
                status: 'Cancelled',
                refundStatus: 'processed',
              }),
            },
          ],
        });
        mockCollection.mockReturnValue({ where, limit, get } as never);
 
        await markOrderRefundByPaymentId('pay_1', 'failed');
 
        expect(update).not.toHaveBeenCalled();
      });
 
      it('markOrderRefundByPaymentId records a failed refund', async () => {
        const update = jest.fn();
        const where = jest.fn().mockReturnThis();
        const limit = jest.fn().mockReturnThis();
        const get = jest.fn().mockResolvedValue({
          empty: false,
          docs: [
            {
              ref: { update },
              data: () => ({ ...ORDER, refundStatus: 'pending' }),
            },
          ],
        });
        mockCollection.mockReturnValue({ where, limit, get } as never);
 
        await markOrderRefundByPaymentId('pay_1', 'failed');
 
        expect(update).toHaveBeenCalledWith(
          expect.objectContaining({ refundStatus: 'failed' }),
        );
      });
 
      it('markOrderRefundByPaymentId ignores an unknown payment and a repeat event', async () => {
        const update = jest.fn();
        setupQuery([]);
        await markOrderRefundByPaymentId('pay_unknown', 'processed');
        expect(update).not.toHaveBeenCalled();
 
        const where = jest.fn().mockReturnThis();
        const limit = jest.fn().mockReturnThis();
        const get = jest.fn().mockResolvedValue({
          empty: false,
          docs: [
            {
              ref: { update },
              data: () => ({ ...ORDER, refundStatus: 'processed' }),
            },
          ],
        });
        mockCollection.mockReturnValue({ where, limit, get } as never);
 
        await markOrderRefundByPaymentId('pay_1', 'processed');
        expect(update).not.toHaveBeenCalled();
      });
    });
 
    describe('claimOrderRefundAttempt', () => {
      const CANCELLED: OrderDocument = {
        ...ORDER,
        status: 'Cancelled',
        refundStatus: 'pending',
        refundAttempts: 0,
      };
 
      it('claims the next attempt for a pending refund', async () => {
        const harness = setupTransaction(CANCELLED);
 
        await expect(claimOrderRefundAttempt('ORD-1234', 12)).resolves.toBe(
          'claimed',
        );
        expect(harness.state()?.refundAttempts).toBe(1);
        expect(harness.state()?.refundStatus).toBe('pending');
      });
 
      it('re-claims a previously failed refund', async () => {
        const harness = setupTransaction({
          ...CANCELLED,
          refundStatus: 'failed',
          refundAttempts: 3,
        });
 
        await expect(claimOrderRefundAttempt('ORD-1234', 12)).resolves.toBe(
          'claimed',
        );
        expect(harness.state()?.refundAttempts).toBe(4);
        expect(harness.state()?.refundStatus).toBe('pending');
      });
 
      it('stops claiming once the attempt cap is reached', async () => {
        const harness = setupTransaction({
          ...CANCELLED,
          refundAttempts: 12,
        });
 
        await expect(claimOrderRefundAttempt('ORD-1234', 12)).resolves.toBe(
          'exhausted',
        );
        expect(harness.txUpdate).not.toHaveBeenCalled();
      });
 
      it('refuses to claim a refund that is already processed or skipped', async () => {
        for (const refundStatus of ['processed', 'skipped'] as const) {
          const harness = setupTransaction({
            ...CANCELLED,
            refundStatus,
          });
          await expect(claimOrderRefundAttempt('ORD-1234', 12)).resolves.toBe(
            'not-eligible',
          );
          expect(harness.txUpdate).not.toHaveBeenCalled();
        }
      });
 
      it('refuses to claim an order that is not Cancelled', async () => {
        setupTransaction(ORDER);
        await expect(claimOrderRefundAttempt('ORD-1234', 12)).resolves.toBe(
          'not-eligible',
        );
      });
 
      it('reports missing for an unknown order', async () => {
        setupTransaction(null);
        await expect(claimOrderRefundAttempt('ORD-9999', 12)).resolves.toBe(
          'missing',
        );
      });
    });
 
    describe('listOrdersAwaitingRefund', () => {
      it('returns only cancelled orders under the attempt cap, newest first', async () => {
        const query = setupQuery([
          {
            ...ORDER,
            orderId: 'ORD-6',
            status: 'Cancelled',
            refundStatus: 'pending',
            refundAttempts: 1,
          },
          {
            ...ORDER,
            orderId: 'ORD-5',
            status: 'Cancelled',
            refundStatus: 'skipped',
          },
          {
            ...ORDER,
            orderId: 'ORD-4',
            status: 'Cancelled',
            refundStatus: 'processed',
          },
          {
            ...ORDER,
            orderId: 'ORD-3',
            status: 'Cancelled',
            refundStatus: 'failed',
            refundAttempts: 12,
          },
          {
            ...ORDER,
            orderId: 'ORD-2',
            status: 'Cancelled',
            refundStatus: 'failed',
            refundAttempts: 2,
          },
          {
            ...ORDER,
            orderId: 'ORD-1',
            status: 'Cancelled',
            refundStatus: 'pending',
          },
          { ...ORDER, orderId: 'ORD-7', status: 'Confirmed' },
        ]);
 
        const awaiting = await listOrdersAwaitingRefund(12);
 
        expect(awaiting.map((order) => order.orderId)).toStrictEqual([
          'ORD-6',
          'ORD-2',
          'ORD-1',
        ]);
        expect(query.where).toHaveBeenCalledWith('status', '==', 'Cancelled');
        expect(query.where).toHaveBeenCalledWith('refundStatus', 'in', [
          'pending',
          'failed',
        ]);
      });
 
      it('returns nothing when no refund is outstanding', async () => {
        setupQuery([]);
        await expect(listOrdersAwaitingRefund(12)).resolves.toStrictEqual([]);
      });
 
      it('lists processed refunds that have a provider refund id but no bank reference', async () => {
        const query = setupQuery([
          {
            ...ORDER,
            orderId: 'ORD-MISSING-REF',
            status: 'Cancelled',
            refundStatus: 'processed',
            refundId: 'rfnd_123',
            razorpayPaymentId: 'pay_123',
          },
          {
            ...ORDER,
            orderId: 'ORD-HAS-REF',
            status: 'Cancelled',
            refundStatus: 'processed',
            refundId: 'rfnd_456',
            refundBankReferenceNumber: 'UTR1',
          },
          {
            ...ORDER,
            orderId: 'ORD-NO-ID',
            status: 'Cancelled',
            refundStatus: 'processed',
          },
        ]);
 
        await expect(
          listProcessedRefundsMissingBankReference(),
        ).resolves.toMatchObject([{ orderId: 'ORD-MISSING-REF' }]);
        expect(query.where).toHaveBeenCalledWith(
          'refundStatus',
          '==',
          'processed',
        );
      });
    });
 
    describe('listKitchenOrdersNewestFirst', () => {
      it('returns Confirmed and Accepted orders newest first, excluding Cancelled and Done', async () => {
        const query = setupQuery([
          { ...ORDER, orderId: 'ORD-1', status: 'Accepted' },
          { ...ORDER, orderId: 'ORD-2', status: 'Confirmed' },
          { ...ORDER, orderId: 'ORD-3', status: 'Cancelled' },
          { ...ORDER, orderId: 'ORD-4', status: 'Done' },
        ]);
 
        const queue = await listKitchenOrdersNewestFirst();
 
        expect(queue.map((order) => order.orderId)).toStrictEqual([
          'ORD-2',
          'ORD-1',
        ]);
        expect(query.where).toHaveBeenCalledWith('status', 'in', [
          'Confirmed',
          'Accepted',
        ]);
      });
 
      it('returns an empty queue when nothing is active', async () => {
        setupQuery([]);
        await expect(listKitchenOrdersNewestFirst()).resolves.toStrictEqual([]);
      });
 
      it('sorts by creation time, breaking ties on the order reference', async () => {
        const later: OrderDocument = {
          ...ORDER,
          orderId: 'ORD-2222',
          status: 'Accepted',
          createdAt: '2026-08-24T05:00:00.000Z',
        };
        const tieOlderRef: OrderDocument = {
          ...ORDER,
          orderId: 'ORD-1112',
          status: 'Confirmed',
          createdAt: '2026-08-24T04:00:00.000Z',
        };
        const tieEarlierRef: OrderDocument = {
          ...ORDER,
          orderId: 'ORD-1111',
          status: 'Confirmed',
          createdAt: '2026-08-24T04:00:00.000Z',
        };
        setupQuery([tieEarlierRef, later, tieOlderRef]);
 
        const queue = await listKitchenOrdersNewestFirst();
 
        expect(queue.map((order) => order.orderId)).toStrictEqual([
          'ORD-2222',
          'ORD-1112',
          'ORD-1111',
        ]);
      });
    });
 
    it('hasOngoingOrders treats Confirmed and Accepted as ongoing but not Cancelled', async () => {
      const query = setupQuery([]);
 
      await expect(hasOngoingOrders('user-1')).resolves.toBe(false);
      expect(query.where).toHaveBeenCalledWith('uid', '==', 'user-1');
      expect(query.where).toHaveBeenCalledWith('status', 'in', [
        'Confirmed',
        'Accepted',
      ]);
      expect(query.where).not.toHaveBeenCalledWith('status', 'in', [
        'Confirmed',
        'Accepted',
        'Cancelled',
      ]);
 
      setupQuery([ORDER]);
      await expect(hasOngoingOrders('user-1')).resolves.toBe(true);
    });
  });
});
 