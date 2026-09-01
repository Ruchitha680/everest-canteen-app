import { createHmac } from 'node:crypto';

import { getCart } from '../models/cartModel';
import { getMenuItem } from '../models/menuModel';
import { createOrder, orderIdExists } from '../models/orderModel';
import { getRazorpayKeySecret } from '../config/env';
import { getCanteenFirestore } from '../config/firebase';
import { sendOrderPlacedNotification } from './notificationService';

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
}));

import {
  OrderValidationError,
  confirmPaymentAndCreateOrder,
} from './orderService';

const mockGetCart = jest.mocked(getCart);
const mockGetMenuItem = jest.mocked(getMenuItem);
const mockCreateOrder = jest.mocked(createOrder);
const mockOrderIdExists = jest.mocked(orderIdExists);
const mockGetKeySecret = jest.mocked(getRazorpayKeySecret);
const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);
const mockSendOrderPlacedNotification = jest.mocked(
  sendOrderPlacedNotification,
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

function validSignature() {
  return signatureFor(
    CONFIRMATION.razorpayOrderId,
    CONFIRMATION.razorpayPaymentId,
  );
}

function mockUserNotificationPath(): void {
  mockSendOrderPlacedNotification.mockResolvedValue(undefined);

  mockGetCanteenFirestore.mockReturnValue({
    collection: () => ({
      doc: () => ({
        get: async () => ({
          exists: true,
          data: () => ({ uid: 'user-1', username: 'Chef' }),
        }),
      }),
    }),
  } as unknown as ReturnType<typeof getCanteenFirestore>);
}

beforeEach(() => {
  mockGetCart.mockReset();
  mockGetMenuItem.mockReset();
  mockCreateOrder.mockReset();
  mockOrderIdExists.mockReset();
  mockGetKeySecret.mockReset();
  mockGetCanteenFirestore.mockReset();
  mockSendOrderPlacedNotification.mockReset();

  mockGetKeySecret.mockReturnValue(SECRET);
  mockOrderIdExists.mockResolvedValue(false);
  mockUserNotificationPath();
});

describe('orderService — cart validation against menu', () => {
  it('rejects order when cart has an unavailable item', async () => {
    mockGetCart.mockResolvedValue({
      items: [
        {
          itemId: 'item-1',
          name: 'Egg Biryani',
          unitPrice: 80,
          qty: 1,
        },
      ],
      updatedAt: 1,
    });

    mockGetMenuItem.mockResolvedValue({
      id: 'item-1',
      name: 'Egg Biryani',
      price: 80,
      available: false,
      minQuantity: null,
      categoryId: 'lunch',
    });

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: validSignature(),
      }),
    ).rejects.toThrow(OrderValidationError);

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: validSignature(),
      }),
    ).rejects.toThrow(/unavailable/i);

    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('rejects order when cart qty is below minimum', async () => {
    mockGetCart.mockResolvedValue({
      items: [
        {
          itemId: 'item-1',
          name: 'Samosa',
          unitPrice: 15,
          qty: 3,
        },
      ],
      updatedAt: 1,
    });

    mockGetMenuItem.mockResolvedValue({
      id: 'item-1',
      name: 'Samosa',
      price: 15,
      available: true,
      minQuantity: 5,
      categoryId: 'snacks',
    });

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: validSignature(),
      }),
    ).rejects.toThrow(OrderValidationError);

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: validSignature(),
      }),
    ).rejects.toThrow(/minimum/i);

    expect(mockCreateOrder).not.toHaveBeenCalled();
  });

  it('rejects order when item no longer exists in menu', async () => {
    mockGetCart.mockResolvedValue({
      items: [
        {
          itemId: 'deleted-item',
          name: 'Ghost',
          unitPrice: 10,
          qty: 1,
        },
      ],
      updatedAt: 1,
    });

    mockGetMenuItem.mockResolvedValue(null);

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: validSignature(),
      }),
    ).rejects.toThrow(OrderValidationError);

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: validSignature(),
      }),
    ).rejects.toThrow(/no longer available/i);
  });

  it('succeeds when all items are valid and uses the charged checkout price even if the menu price changed', async () => {
    mockGetCart.mockResolvedValue({
      items: [
        {
          itemId: 'item-1',
          name: 'Vada Pav',
          unitPrice: 15,
          qty: 2,
        },
      ],
      updatedAt: 1,
    });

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

    // The order must reflect the amount the customer was charged (15), not the
    // current menu price (20), so a price change can never create a
    // wrong-total order after payment succeeds.
    expect(result.order.items[0]!.unitPriceRupees).toBe(15);
    expect(result.order.items[0]!.lineAmountPaise).toBe(3000);
    expect(result.order.amountPaise).toBe(3000);
    expect(mockCreateOrder).toHaveBeenCalledTimes(1);
  });
});
