import { isOrderSummary } from './orderSummaryGuard';

const BASE = {
  orderId: 'ORD-2633',
  uid: 'user-1',
  status: 'Confirmed',
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 2000,
  currency: 'INR',
};

describe('isOrderSummary', () => {
  it.each(['Confirmed', 'Accepted', 'Done', 'Cancelled'])(
    'accepts the %s status',
    (status) => {
      expect(isOrderSummary({ ...BASE, status })).toBe(true);
    },
  );

  it('rejects an unknown status', () => {
    expect(isOrderSummary({ ...BASE, status: 'Refunded' })).toBe(false);
  });

  it('rejects a missing status', () => {
    const { status: _status, ...withoutStatus } = BASE;
    expect(isOrderSummary(withoutStatus)).toBe(false);
  });

  it.each([
    ['orderId', { orderId: 42 }],
    ['uid', { uid: null }],
    ['createdAt', { createdAt: 123 }],
    ['items', { items: 'nope' }],
    ['amountPaise', { amountPaise: '2000' }],
    ['currency', { currency: 'USD' }],
  ])('rejects a bad %s', (_field, override) => {
    expect(isOrderSummary({ ...BASE, ...override })).toBe(false);
  });

  it('accepts the optional refund fields', () => {
    expect(
      isOrderSummary({
        ...BASE,
        status: 'Cancelled',
        cancelledAt: '2026-08-24T04:00:00.000Z',
        cancelledBy: 'user',
        refundStatus: 'pending',
        refundAmountPaise: 2000,
        refundId: 'rfnd_123',
        refundBankReferenceNumber: 'UTR408712345678',
        refundAttempts: 1,
        refundLastError: 'provider unreachable',
        refundNextRetryAt: '2026-08-24T04:15:00.000Z',
      }),
    ).toBe(true);
  });

  it.each([
    ['refundStatus', { refundStatus: 'refunded' }],
    ['refundStatus null', { refundStatus: null }],
    ['refundAmountPaise', { refundAmountPaise: '2000' }],
    ['refundId', { refundId: 7 }],
    ['refundBankReferenceNumber', { refundBankReferenceNumber: 42 }],
  ])('rejects a bad %s', (_field, override) => {
    expect(isOrderSummary({ ...BASE, ...override })).toBe(false);
  });

  it('rejects non-objects', () => {
    expect(isOrderSummary(null)).toBe(false);
    expect(isOrderSummary('ORD-2633')).toBe(false);
    expect(isOrderSummary(undefined)).toBe(false);
  });

  it('keeps a mixed-status array intact so the whole cache is not discarded', () => {
    const cache = [
      { ...BASE, orderId: 'ORD-1', status: 'Confirmed' },
      { ...BASE, orderId: 'ORD-2', status: 'Accepted' },
      { ...BASE, orderId: 'ORD-3', status: 'Cancelled' },
      { ...BASE, orderId: 'ORD-4', status: 'Done' },
    ];

    expect(cache.every(isOrderSummary)).toBe(true);
  });
});

describe('isOrderSummary cooking request compatibility (016)', () => {
  const LINE = {
    itemId: 'breakfast-aloo-paratha',
    name: 'Aloo Paratha',
    unitPriceRupees: 20,
    quantity: 2,
    lineAmountPaise: 4000,
  };

  it('accepts a legacy cached order with no order-level request', () => {
    expect(isOrderSummary({ ...BASE, items: [LINE] })).toBe(true);
  });

  it('accepts an order carrying one order-level request', () => {
    expect(
      isOrderSummary({
        ...BASE,
        items: [LINE],
        cookingRequest: 'less spicy, no onions',
      }),
    ).toBe(true);
  });

  it('accepts an empty-string order-level request', () => {
    expect(isOrderSummary({ ...BASE, items: [LINE], cookingRequest: '' })).toBe(
      true,
    );
  });

  it('rejects a non-string order-level request', () => {
    expect(
      isOrderSummary({
        ...BASE,
        items: [LINE],
        cookingRequest: { 'item-1': 'less spicy' },
      }),
    ).toBe(false);
  });

  it('tolerates a mixed cache of request and request-free orders', () => {
    const cache = [
      { ...BASE, items: [LINE] },
      {
        ...BASE,
        orderId: 'ORD-2634',
        items: [LINE],
        cookingRequest: 'no onions',
      },
    ];
    expect(cache.every(isOrderSummary)).toBe(true);
  });
});
