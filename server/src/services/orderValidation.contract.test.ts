import { createHmac } from 'node:crypto';

import {
  claimPaymentIntentAndCreateOrder,
  getPaymentIntent,
} from '../models/paymentIntentModel';
import { getMenuItem } from '../models/menuModel';
import { getRazorpayKeyId, getRazorpayKeySecret } from '../config/env';
import { getCanteenFirestore } from '../config/firebase';
import { claimOrderPlacedNotification } from '../models/orderModel';
import {
  sendNewOrderToChefs,
  sendOrderPlacedUserNotification,
} from './notificationService';

jest.mock('../models/paymentIntentModel', () => ({
  claimPaymentIntentAndCreateOrder: jest.fn(),
  getPaymentIntent: jest.fn(),
}));
jest.mock('../models/menuModel', () => ({ getMenuItem: jest.fn() }));
jest.mock('../models/orderModel', () => ({
  ...jest.requireActual('../models/orderModel'),
  claimOrderPlacedNotification: jest.fn(),
}));
jest.mock('../config/env', () => ({
  getRazorpayKeyId: jest.fn(),
  getRazorpayKeySecret: jest.fn(),
}));

jest.mock('../config/firebase', () => ({
  getCanteenFirestore: jest.fn(() => ({
    doc: jest.fn(() => ({
      get: jest.fn().mockResolvedValue({
        get: jest.fn().mockReturnValue(undefined),
      }),
    })),
  })),
}));

jest.mock('./notificationService', () => ({
  sendNewOrderToChefs: jest.fn(),
  sendOrderPlacedUserNotification: jest.fn(),
}));

import {
  OrderValidationError,
  confirmPaymentAndCreateOrder,
} from './orderService';

const mockClaimIntent = jest.mocked(claimPaymentIntentAndCreateOrder);
const mockGetPaymentIntent = jest.mocked(getPaymentIntent);
const mockGetMenuItem = jest.mocked(getMenuItem);
const mockGetKeyId = jest.mocked(getRazorpayKeyId);
const mockGetKeySecret = jest.mocked(getRazorpayKeySecret);
const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);
const mockClaimOrderPlacedNotification = jest.mocked(
  claimOrderPlacedNotification,
);
const mockSendOrderPlacedUserNotification = jest.mocked(
  sendOrderPlacedUserNotification,
);
const mockSendNewOrderToChefs = jest.mocked(sendNewOrderToChefs);

const SECRET = 'rzp_secret_test';

function signatureFor(orderId: string, paymentId: string): string {
  return createHmac('sha256', SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

const CONFIRMATION = {
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  razorpayPaymentId: 'pay_29QQoUBi66xm2f',
};

function validSignature() {
  return signatureFor(
    CONFIRMATION.razorpayOrderId,
    CONFIRMATION.razorpayPaymentId,
  );
}

const INTENT = {
  uid: 'user-1',
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  items: [
    {
      itemId: 'item-1',
      name: 'Vada Pav',
      unitPriceRupees: 15,
      quantity: 2,
    },
  ],
  amountPaise: 3000,
  currency: 'INR' as const,
  status: 'pending' as const,
  createdAt: '2026-08-24T03:00:00.000Z',
};

function mockUserNotificationPath(): void {
  mockSendOrderPlacedUserNotification.mockResolvedValue(undefined);
  mockSendNewOrderToChefs.mockResolvedValue(undefined);

  mockGetCanteenFirestore.mockReturnValue({
    collection: () => ({
      doc: () => ({
        get: async () => ({
          exists: true,
          data: () => ({ uid: 'user-1', username: 'Chef' }),
        }),
        update: jest.fn().mockResolvedValue(undefined),
      }),
    }),
  } as unknown as ReturnType<typeof getCanteenFirestore>);
}

beforeEach(() => {
  mockClaimIntent.mockReset();
  mockGetPaymentIntent.mockReset();
  mockGetMenuItem.mockReset();
  mockGetKeyId.mockReset();
  mockGetKeySecret.mockReset();
  mockGetCanteenFirestore.mockReset();
  mockClaimOrderPlacedNotification.mockReset();
  mockClaimOrderPlacedNotification.mockResolvedValue('claimed');
  mockSendOrderPlacedUserNotification.mockReset();
  mockSendNewOrderToChefs.mockReset();

  mockGetKeySecret.mockReturnValue(SECRET);
  mockGetKeyId.mockReturnValue('rzp_test_key1234');
  mockGetPaymentIntent.mockResolvedValue(INTENT);
  mockClaimIntent.mockImplementation(
    async (_razorpayOrderId, _razorpayPaymentId, buildOrder) => {
      const order = buildOrder('ORD-1234');
      return { kind: 'created', order, orderDocId: 'doc-1' };
    },
  );
  mockUserNotificationPath();
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ status: 'captured', id: 'pay_29QQoUBi66xm2f' }),
  }) as unknown as typeof fetch;
});

describe('orderService — intent snapshot is authoritative for the order', () => {
  it('rejects confirmation for a checkout that never produced a payment intent', async () => {
    mockGetPaymentIntent.mockResolvedValue(null);

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: validSignature(),
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('rejects confirmation when the intent belongs to another user', async () => {
    mockGetPaymentIntent.mockResolvedValue({ ...INTENT, uid: 'hacker' });

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: validSignature(),
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('rejects a tampered signature without reading the intent', async () => {
    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor('order_OTHER', 'pay_OTHER'),
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('builds the order from the charged intent snapshot even if the menu price moved', async () => {
    // The customer was charged 15/unit at checkout; the menu now reads 20. The
    // order must still charge the snapshot price so a price change can never
    // create a wrong-total order after payment succeeds.
    mockGetMenuItem.mockResolvedValue({
      id: 'item-1',
      name: 'Vada Pav',
      price: 20,
      available: true,
      minQuantity: null,
      categoryId: 'snacks',
    });

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: validSignature(),
    });

    expect(result.order.items[0]!.unitPriceRupees).toBe(15);
    expect(result.order.items[0]!.lineAmountPaise).toBe(3000);
    expect(result.order.amountPaise).toBe(3000);
    expect(mockGetMenuItem).not.toHaveBeenCalled();
    expect(mockClaimIntent).toHaveBeenCalledTimes(1);
  });

  it('sends the user order-placed notification but not the chef alert when a webhook already claimed the intent', async () => {
    mockClaimIntent.mockResolvedValueOnce({
      kind: 'existing',
      order: {
        orderId: 'ORD-1234',
        uid: 'user-1',
        status: 'Confirmed',
        createdAt: '2026-08-24T03:00:00.000Z',
        items: [
          {
            itemId: 'item-1',
            name: 'Vada Pav',
            unitPriceRupees: 15,
            quantity: 2,
            lineAmountPaise: 3000,
          },
        ],
        amountPaise: 3000,
        currency: 'INR',
        razorpayOrderId: 'order_RB58MiP5SPFYyM',
        razorpayPaymentId: 'pay_29QQoUBi66xm2f',
      },
      orderDocId: 'doc-1',
    });

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: validSignature(),
    });

    expect(result.order.orderId).toBe('ORD-1234');
    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledTimes(1);
    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ORD-1234',
      }),
      undefined,
    );
    expect(mockSendNewOrderToChefs).not.toHaveBeenCalled();
  });
});

describe('cooking request compatibility (contract order-line-item.md)', () => {
  it('produces a request-free order body with no cookingRequest key and unchanged amountPaise', async () => {
    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: validSignature(),
    });

    expect(result.order.items[0]).toStrictEqual({
      itemId: 'item-1',
      name: 'Vada Pav',
      unitPriceRupees: 15,
      quantity: 2,
      lineAmountPaise: 3000,
    });
    expect('cookingRequest' in result.order.items[0]!).toBe(false);
    expect(result.order.amountPaise).toBe(3000);
    expect(result.order).not.toHaveProperty('cookingRequest');
    expect(result.order).not.toHaveProperty('cookingRequests');
  });

  it('keeps amountPaise identical when the intent carries a cooking request', async () => {
    mockGetPaymentIntent.mockResolvedValue({
      ...INTENT,
      cookingRequest: 'less spicy',
    });

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: validSignature(),
    });

    expect(result.order.cookingRequest).toBe('less spicy');
    expect(result.order.amountPaise).toBe(3000);
    expect(result.order.items[0]!.lineAmountPaise).toBe(3000);
  });
});
