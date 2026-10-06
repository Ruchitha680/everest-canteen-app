import type { OrderSummary } from '../types';
import {
  dedupeOrders,
  isCancelledOrder,
  isDeliveredOrder,
  isKitchenOngoingOrder,
  isOngoingOrder,
  partitionOrders,
} from './orderTabs';

const BASE: OrderSummary = {
  orderId: 'ORD-1111',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 2000,
  currency: 'INR',
};

function order(overrides: Partial<OrderSummary>): OrderSummary {
  return { ...BASE, ...overrides };
}

describe('orderTabs predicates', () => {
  it('flags only Cancelled orders as cancelled', () => {
    expect(isCancelledOrder(order({ status: 'Cancelled' }))).toBe(true);
    expect(isCancelledOrder(order({ status: 'Confirmed' }))).toBe(false);
    expect(isCancelledOrder(order({ status: 'Accepted' }))).toBe(false);
    expect(isCancelledOrder(order({ status: 'Done' }))).toBe(false);
  });

  it('keeps only Confirmed and Accepted orders in the kitchen queue', () => {
    expect(isKitchenOngoingOrder(order({ status: 'Confirmed' }))).toBe(true);
    expect(isKitchenOngoingOrder(order({ status: 'Accepted' }))).toBe(true);
    expect(isKitchenOngoingOrder(order({ status: 'Cancelled' }))).toBe(false);
    expect(isKitchenOngoingOrder(order({ status: 'Done' }))).toBe(false);
  });

  it('always keeps Confirmed orders ongoing for the customer', () => {
    expect(isOngoingOrder(order({ status: 'Confirmed' }), false)).toBe(true);
    expect(isOngoingOrder(order({ status: 'Confirmed' }), true)).toBe(true);
  });

  it('keeps Accepted orders ongoing only while the refund feature is on', () => {
    expect(isOngoingOrder(order({ status: 'Accepted' }), true)).toBe(true);
    expect(isOngoingOrder(order({ status: 'Accepted' }), false)).toBe(false);
  });

  it('never keeps Cancelled or Done orders ongoing', () => {
    expect(isOngoingOrder(order({ status: 'Cancelled' }), true)).toBe(false);
    expect(isOngoingOrder(order({ status: 'Done' }), true)).toBe(false);
  });

  it('treats Done orders as delivered inside the retention window', () => {
    const now = new Date('2026-08-24T10:00:00.000Z');
    const fresh = order({
      status: 'Done',
      completedAt: '2026-08-24T09:00:00.000Z',
    });
    const stale = order({
      status: 'Done',
      completedAt: '2026-08-20T09:00:00.000Z',
    });

    expect(isDeliveredOrder(fresh, now)).toBe(true);
    expect(isDeliveredOrder(stale, now)).toBe(false);
    expect(isDeliveredOrder(order({ status: 'Confirmed' }), now)).toBe(false);
  });
});

describe('partitionOrders', () => {
  it('splits orders into the three tabs, newest-first on delivered and cancelled', () => {
    const orders = [
      order({ orderId: 'ORD-1', status: 'Confirmed' }),
      order({
        orderId: 'ORD-2',
        status: 'Cancelled',
        createdAt: BASE.createdAt,
      }),
      order({
        orderId: 'ORD-3',
        status: 'Done',
        completedAt: new Date().toISOString(),
        createdAt: '2026-08-24T05:00:00.000Z',
      }),
      order({ orderId: 'ORD-4', status: 'Accepted' }),
      order({
        orderId: 'ORD-0',
        status: 'Cancelled',
        createdAt: BASE.createdAt,
      }),
    ];

    const tabs = partitionOrders(orders, true);

    expect(tabs.ongoing.map((entry) => entry.orderId)).toStrictEqual([
      'ORD-1',
      'ORD-4',
    ]);
    expect(tabs.delivered.map((entry) => entry.orderId)).toStrictEqual([
      'ORD-3',
    ]);
    expect(tabs.cancelled.map((entry) => entry.orderId)).toStrictEqual([
      'ORD-2',
      'ORD-0',
    ]);
  });

  it('drops Accepted orders from ongoing when the refund feature is off', () => {
    const tabs = partitionOrders(
      [order({ status: 'Accepted' }), order({ status: 'Confirmed' })],
      false,
    );

    expect(tabs.ongoing.map((entry) => entry.status)).toStrictEqual([
      'Confirmed',
    ]);
  });
});

describe('dedupeOrders', () => {
  it('keeps the first occurrence of each order id', () => {
    const deduped = dedupeOrders([
      order({ orderId: 'ORD-1', status: 'Cancelled' }),
      order({ orderId: 'ORD-2' }),
      order({ orderId: 'ORD-1', status: 'Confirmed' }),
    ]);

    expect(deduped.map((entry) => [entry.orderId, entry.status])).toStrictEqual(
      [
        ['ORD-1', 'Cancelled'],
        ['ORD-2', 'Confirmed'],
      ],
    );
  });
});
