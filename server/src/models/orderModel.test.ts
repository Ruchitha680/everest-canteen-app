import {
  createOrder,
  listConfirmedOrdersNewestFirst,
  listDoneOrdersDescending,
  listDoneOrdersForDeletion,
  listOrdersByUid,
  orderIdExists,
  transitionOrderToDone,
} from './orderModel';
import type { OrderDocument } from '../types/order';

jest.mock('firebase-admin/firestore', () => {
  const collection = jest.fn();
  const runTransaction = jest.fn();
  return { getFirestore: () => ({ collection, runTransaction }) };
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

  it('createOrder adds an auto-id document to the orders collection', async () => {
    const add = jest.fn().mockResolvedValue({ id: 'auto-id-1' });
    mockCollection.mockReturnValue({ add } as never);

    await createOrder(ORDER);

    expect(mockCollection).toHaveBeenCalledWith('orders');
    expect(add).toHaveBeenCalledWith(ORDER);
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
      expect(query.where).toHaveBeenCalledWith('status', '==', 'Confirmed');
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

  describe('transitionOrderToDone (009 mark as done)', () => {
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
      const txUpdate = jest.fn((_ref: unknown, patch: { status: string }) => {
        if (current !== null) {
          current = { ...current, status: patch.status } as OrderDocument;
        }
      });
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
      expect(harness.txUpdate).toHaveBeenCalledWith('doc-ref', {
        status: 'Done',
      });
      expect(harness.state()?.status).toBe('Done');
    });

    it('reports missing when the order id does not exist and skips the transaction', async () => {
      const harness = setupTransaction(null);

      await expect(transitionOrderToDone('ORD-9999')).resolves.toBe('missing');
      expect(mockRunTransaction).not.toHaveBeenCalled();
      expect(harness.state()).toBeNull();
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

      // Two racing calls share document state through the same harness.
      const [first, second] = [
        await transitionOrderToDone('ORD-1234'),
        await transitionOrderToDone('ORD-1234'),
      ];

      const outcomes = [first, second].sort();
      expect(outcomes).toStrictEqual(['already-done', 'updated']);
      expect(harness.txUpdate).toHaveBeenCalledTimes(1);
    });
  });

  describe('listDoneOrdersForDeletion (011 order cleanup)', () => {
    it('returns document references for Done orders limited to the batch size', async () => {
      const done1 = { ...ORDER, orderId: 'ORD-1111', status: 'Done' as const };
      const done2 = { ...ORDER, orderId: 'ORD-2222', status: 'Done' as const };
      const docRef1 = { id: 'firestore-doc-1' };
      const docRef2 = { id: 'firestore-doc-2' };
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({
        docs: [
          { data: () => done1, ref: docRef1 },
          { data: () => done2, ref: docRef2 },
        ],
      });
      mockCollection.mockReturnValue({ where, limit, get } as never);

      const refs = await listDoneOrdersForDeletion(500);

      expect(mockCollection).toHaveBeenCalledWith('orders');
      expect(where).toHaveBeenCalledWith('status', '==', 'Done');
      expect(limit).toHaveBeenCalledWith(500);
      expect(refs).toStrictEqual([docRef1, docRef2]);
    });

    it('returns an empty array when no Done orders exist', async () => {
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({ docs: [] });
      mockCollection.mockReturnValue({ where, limit, get } as never);

      const refs = await listDoneOrdersForDeletion(500);

      expect(refs).toStrictEqual([]);
    });

    it('applies the configurable batch size limit', async () => {
      const where = jest.fn().mockReturnThis();
      const limit = jest.fn().mockReturnThis();
      const get = jest.fn().mockResolvedValue({ docs: [] });
      mockCollection.mockReturnValue({ where, limit, get } as never);

      await listDoneOrdersForDeletion(100);

      expect(limit).toHaveBeenCalledWith(100);
    });
  });
});
