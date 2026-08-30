import { createHmac } from 'node:crypto';
import { getCart } from '../models/cartModel';
import { getMenuItem } from '../models/menuModel';
import {
  createOrder,
  findOrderByOrderId,
  listConfirmedOrdersNewestFirst,
  listDoneOrdersDescending,
  listOrdersByUid,
  orderIdExists,
  transitionOrderToDone,
} from '../models/orderModel';
import { getRazorpayKeySecret } from '../config/env';
import { getCanteenFirestore } from '../config/firebase';
import {
  sendOrderCompletedNotification,
  sendOrderPlacedNotification,
} from './notificationService';
jest.mock('../models/cartModel', () => ({ getCart: jest.fn() }));
jest.mock('../models/menuModel', () => ({ getMenuItem: jest.fn() }));
jest.mock('../models/orderModel', () => ({
  createOrder: jest.fn(),
  findOrderByOrderId: jest.fn(),
  listConfirmedOrdersNewestFirst: jest.fn(),
  listDoneOrdersDescending: jest.fn(),
  listOrdersByUid: jest.fn(),
  orderIdExists: jest.fn(),
  transitionOrderToDone: jest.fn(),
}));
jest.mock('../config/env', () => ({ getRazorpayKeySecret: jest.fn() }));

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
  sendOrderPlacedNotification: jest.fn(),
  sendOrderCompletedNotification: jest.fn(),
}));

import {
  OrderValidationError,
  confirmPaymentAndCreateOrder,
  listCompletedOrders,
  listOrders,
  listPendingOrders,
  markOrderDone,
} from './orderService';

const mockGetCart = jest.mocked(getCart);
const mockGetMenuItem = jest.mocked(getMenuItem);
const mockCreateOrder = jest.mocked(createOrder);
const mockFindOrder = jest.mocked(findOrderByOrderId);
const mockListConfirmed = jest.mocked(listConfirmedOrdersNewestFirst);
const mockListDone = jest.mocked(listDoneOrdersDescending);
const mockTransition = jest.mocked(transitionOrderToDone);
const mockListOrdersByUid = jest.mocked(listOrdersByUid);
const mockOrderIdExists = jest.mocked(orderIdExists);
const mockGetKeySecret = jest.mocked(getRazorpayKeySecret);
const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);
const mockSendOrderPlacedNotification = jest.mocked(
  sendOrderPlacedNotification,
);
const mockSendOrderCompletedNotification = jest.mocked(
  sendOrderCompletedNotification,
);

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

const CART = {
  items: [
    {
      itemId: 'breakfast-aloo-paratha',
      name: 'Aloo Paratha',
      unitPrice: 20,
      qty: 2,
    },
    {
      itemId: 'drinks-lassi',
      name: 'Lassi',
      unitPrice: 30,
      qty: 1,
    },
  ],
  updatedAt: 1,
};

function setupHappyPath(): void {
  mockGetKeySecret.mockReturnValue(SECRET);
  mockOrderIdExists.mockResolvedValue(false);
  mockGetCart.mockResolvedValue(CART);

  mockGetMenuItem.mockImplementation(async (itemId: string) => {
    const items: Record<
      string,
      { name: string; price: number; available: boolean }
    > = {
      'breakfast-aloo-paratha': {
        name: 'Aloo Paratha',
        price: 20,
        available: true,
      },
      'drinks-lassi': {
        name: 'Lassi',
        price: 30,
        available: true,
      },
    };

    const item = items[itemId];

    return item
      ? {
          id: itemId,
          ...item,
          minQuantity: null,
          categoryId: '',
        }
      : null;
  });

  mockSendOrderPlacedNotification.mockResolvedValue(undefined);

  mockGetCanteenFirestore.mockReturnValue({
    collection: () => ({
      doc: () => ({
        get: async () => ({
          exists: true,
          data: () => ({
            uid: 'user-1',
            username: 'Chef',
          }),
        }),
      }),
    }),
  } as unknown as ReturnType<typeof getCanteenFirestore>);
}

describe('orderService.confirmPaymentAndCreateOrder', () => {
  beforeEach(() => {
    mockGetCart.mockReset();
    mockGetMenuItem.mockReset();
    mockCreateOrder.mockReset();
    mockOrderIdExists.mockReset();
    mockGetKeySecret.mockReset();
    mockGetCanteenFirestore.mockReset();
    mockSendOrderPlacedNotification.mockReset();
  });

  it('verifies a genuine signature and persists a Confirmed order snapshot', async () => {
    setupHappyPath();

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(result.order).toStrictEqual({
      orderId: expect.stringMatching(/^ORD-\d{4}$/),
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: expect.any(String),
      items: [
        {
          itemId: 'breakfast-aloo-paratha',
          name: 'Aloo Paratha',
          unitPriceRupees: 20,
          quantity: 2,
          lineAmountPaise: 4000,
        },
        {
          itemId: 'drinks-lassi',
          name: 'Lassi',
          unitPriceRupees: 30,
          quantity: 1,
          lineAmountPaise: 3000,
        },
      ],
      amountPaise: 7000,
      currency: 'INR',
    });

    expect(new Date(result.order.createdAt).toISOString()).toBe(
      result.order.createdAt,
    );

    expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    expect(mockCreateOrder).toHaveBeenCalledWith(result.order);
  });

  it('awaits and fires the order-placed notification once after persisting', async () => {
    setupHappyPath();

    await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(mockCreateOrder).toHaveBeenCalledTimes(1);
    expect(mockSendOrderPlacedNotification).toHaveBeenCalledTimes(1);
    expect(mockSendOrderPlacedNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: expect.stringMatching(/^ORD-\d{4}$/),
      }),
      expect.objectContaining({
        uid: 'user-1',
      }),
      undefined,
    );
  });

  it('keeps the order successful when notification sending throws (FR-008)', async () => {
    setupHappyPath();

    mockSendOrderPlacedNotification.mockRejectedValue(new Error('fcm down'));

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(result.order.status).toBe('Confirmed');
    expect(mockCreateOrder).toHaveBeenCalledTimes(1);
  });

  it('rejects a tampered signature with NO persistence', async () => {
    setupHappyPath();

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor('order_OTHER', 'pay_OTHER'),
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockCreateOrder).not.toHaveBeenCalled();
    expect(mockGetCart).not.toHaveBeenCalled();
  });

  it('rejects missing or blank confirmation fields before touching the secret or any model', async () => {
    await expect(
      confirmPaymentAndCreateOrder('user-1', {}),
    ).rejects.toBeInstanceOf(OrderValidationError);

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        razorpayOrderId: '',
        razorpayPaymentId: 'pay_x',
        razorpaySignature: 'sig',
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockGetKeySecret).not.toHaveBeenCalled();
    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('mints ORD-#### references in the 1000-9999 range with collision retry', async () => {
    setupHappyPath();

    mockOrderIdExists
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(mockOrderIdExists).toHaveBeenCalledTimes(3);
    expect(result.order.orderId).toMatch(/^ORD-\d{4}$/);
    expect(Number(result.order.orderId.slice(4))).toBeGreaterThanOrEqual(1000);
    expect(Number(result.order.orderId.slice(4))).toBeLessThanOrEqual(9999);
  });

  it('gives up after bounded collision retries instead of looping forever', async () => {
    setupHappyPath();

    mockOrderIdExists.mockResolvedValue(true);

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toThrow(/order reference/i);

    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('refuses to persist when the cart has no items at confirmation time', async () => {
    mockGetKeySecret.mockReturnValue(SECRET);
    mockOrderIdExists.mockResolvedValue(false);
    mockGetCart.mockResolvedValue({
      items: [],
      updatedAt: 1,
    });

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockCreateOrder).not.toHaveBeenCalled();
  });
});

describe('orderService.listOrders', () => {
  beforeEach(() => {
    mockListOrdersByUid.mockReset();
  });

  it('returns orders for the uid sorted newest first', async () => {
    const older = {
      orderId: 'ORD-1001',
      createdAt: '2026-08-23T12:32:00.000Z',
    };

    const newer = {
      orderId: 'ORD-2633',
      createdAt: '2026-08-24T03:00:00.000Z',
    };

    // Model returns unsorted; the service must sort descending.
    mockListOrdersByUid.mockResolvedValue([older, newer] as never);

    const result = await listOrders('user-1');

    expect(mockListOrdersByUid).toHaveBeenCalledWith('user-1');

    expect(result.orders.map((o) => o.orderId)).toStrictEqual([
      'ORD-2633',
      'ORD-1001',
    ]);
  });
});

describe('orderService.listPendingOrders (kitchen queue)', () => {
  beforeEach(() => {
    mockListConfirmed.mockReset();
  });

  it('returns the newest-first pending queue from the model', async () => {
    const first = {
      orderId: 'ORD-1111',
    };

    const second = {
      orderId: 'ORD-2222',
    };

    mockListConfirmed.mockResolvedValue([first, second] as never);

    const result = await listPendingOrders();

    expect(mockListConfirmed).toHaveBeenCalledTimes(1);
    expect(result).toStrictEqual({
      orders: [first, second],
    });
  });
});

describe('orderService.listCompletedOrders (kitchen delivered history)', () => {
  beforeEach(() => {
    mockListDone.mockReset();
  });

  it('returns the completed orders from the model', async () => {
    const done = {
      orderId: 'ORD-3333',
      status: 'Done',
    };

    mockListDone.mockResolvedValue([done] as never);

    const result = await listCompletedOrders();

    expect(mockListDone).toHaveBeenCalledTimes(1);
    expect(result).toStrictEqual({
      orders: [done],
    });
  });
});

describe('orderService.markOrderDone (009 chef completion)', () => {
  beforeEach(() => {
    mockFindOrder.mockReset();
    mockTransition.mockReset();
    mockSendOrderCompletedNotification.mockReset();
  });

  it('rejects bodies that are not exactly {status:"Done"}', async () => {
    await expect(
      markOrderDone('ORD-1234', {
        status: 'Confirmed',
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    await expect(markOrderDone('ORD-1234', {})).rejects.toBeInstanceOf(
      OrderValidationError,
    );

    await expect(
      markOrderDone('ORD-1234', {
        status: 'Done',
        extra: true,
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockTransition).not.toHaveBeenCalled();
  });

  it('maps a missing order to the not-found outcome', async () => {
    mockTransition.mockResolvedValue('missing');

    await expect(
      markOrderDone('ORD-9999', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'not-found',
    });

    expect(mockTransition).toHaveBeenCalledWith('ORD-9999');
  });

  it('maps an already-done order to the conflict outcome', async () => {
    mockTransition.mockResolvedValue('already-done');

    await expect(
      markOrderDone('ORD-1234', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'conflict',
    });
  });

  it('returns the completed order on success', async () => {
    mockTransition.mockResolvedValue('updated');

    const completed = {
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Done' as const,
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [] as never[],
      amountPaise: 2000,
      currency: 'INR' as const,
    };

    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: completed,
    } as never);

    await expect(
      markOrderDone('ORD-1234', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'ok',
      order: completed,
    });
  });

  it('triggers the completion notification on the first successful transition', async () => {
    mockTransition.mockResolvedValue('updated');

    const completed = {
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Done' as const,
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [] as never[],
      amountPaise: 2000,
      currency: 'INR' as const,
    };

    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: completed,
    } as never);

    await markOrderDone('ORD-1234', { status: 'Done' });

    expect(mockSendOrderCompletedNotification).toHaveBeenCalledTimes(1);
    expect(mockSendOrderCompletedNotification).toHaveBeenCalledWith(completed);
  });

  it('does not notify when the order is missing', async () => {
    mockTransition.mockResolvedValue('missing');

    await expect(
      markOrderDone('ORD-9999', { status: 'Done' }),
    ).resolves.toStrictEqual({ kind: 'not-found' });

    expect(mockSendOrderCompletedNotification).not.toHaveBeenCalled();
  });

  it('does not notify (no duplicate) when the order is already done', async () => {
    mockTransition.mockResolvedValue('already-done');

    await expect(
      markOrderDone('ORD-1234', { status: 'Done' }),
    ).resolves.toStrictEqual({ kind: 'conflict' });

    expect(mockSendOrderCompletedNotification).not.toHaveBeenCalled();
  });

  it('keeps the order Done even when the notification send fails', async () => {
    mockTransition.mockResolvedValue('updated');

    const completed = {
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Done' as const,
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [] as never[],
      amountPaise: 2000,
      currency: 'INR' as const,
    };

    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: completed,
    } as never);
    mockSendOrderCompletedNotification.mockRejectedValue(new Error('fcm down'));

    await expect(
      markOrderDone('ORD-1234', { status: 'Done' }),
    ).resolves.toStrictEqual({
      kind: 'ok',
      order: completed,
    });

    expect(mockSendOrderCompletedNotification).toHaveBeenCalledTimes(1);
  });
});
