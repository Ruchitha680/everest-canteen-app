import { createOrder, listOrdersByUid, orderIdExists } from './orderModel';
import type { OrderDocument } from '../types/order';

jest.mock('firebase-admin/firestore', () => {
  const collection = jest.fn();
  return { getFirestore: () => ({ collection }) };
});

import { getFirestore } from 'firebase-admin/firestore';

const mockCollection = jest.mocked(getFirestore().collection as jest.Mock);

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
});
