import { createHmac } from 'node:crypto';
import { getCart } from '../models/cartModel';
import {
  createOrder,
  listOrdersByUid,
  orderIdExists,
} from '../models/orderModel';
import { getRazorpayKeySecret } from '../config/env';

jest.mock('../models/cartModel', () => ({ getCart: jest.fn() }));
jest.mock('../models/orderModel', () => ({
  createOrder: jest.fn(),
  listOrdersByUid: jest.fn(),
  orderIdExists: jest.fn(),
}));
jest.mock('../config/env', () => ({ getRazorpayKeySecret: jest.fn() }));

import {
  OrderValidationError,
  confirmPaymentAndCreateOrder,
  listOrders,
} from './orderService';

const mockGetCart = jest.mocked(getCart);
const mockCreateOrder = jest.mocked(createOrder);
const mockListOrdersByUid = jest.mocked(listOrdersByUid);
const mockOrderIdExists = jest.mocked(orderIdExists);
const mockGetKeySecret = jest.mocked(getRazorpayKeySecret);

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
    { itemId: 'drinks-lassi', name: 'Lassi', unitPrice: 30, qty: 1 },
  ],
  updatedAt: 1,
};

function setupHappyPath(): void {
  mockGetKeySecret.mockReturnValue(SECRET);
  mockOrderIdExists.mockResolvedValue(false);
  mockGetCart.mockResolvedValue(CART);
}

describe('orderService.confirmPaymentAndCreateOrder', () => {
  beforeEach(() => {
    mockGetCart.mockReset();
    mockCreateOrder.mockReset();
    mockOrderIdExists.mockReset();
    mockGetKeySecret.mockReset();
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
    mockGetCart.mockResolvedValue({ items: [], updatedAt: 1 });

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
