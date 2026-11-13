import { createHmac } from 'node:crypto';
import {
  claimPaymentIntentAndCreateOrder,
  getPaymentIntent,
} from '../models/paymentIntentModel';
import {
  claimOrderPlacedNotification,
  findOrderByOrderId,
  listCancelledOrdersDescending,
  listDoneOrdersDescending,
  listKitchenOrdersNewestFirst,
  listOrdersByUid,
  orderWithinRetention,
  transitionOrderToAccepted,
  transitionOrderToCancelled,
  transitionOrderToDone,
} from '../models/orderModel';
import {
  getRazorpayKeyId,
  getRazorpayKeySecret,
  refundFeatureEnabled,
} from '../config/env';
import { AUTO_CANCEL_DELAY_MS } from '../types/order';
import { getCanteenFirestore } from '../config/firebase';
import {
  sendNewOrderToChefs,
  sendOrderAcceptedNotification,
  sendOrderCancelledNotification,
  sendOrderCompletedNotification,
  sendOrderPlacedUserNotification,
} from './notificationService';

jest.mock('../models/paymentIntentModel', () => ({
  claimPaymentIntentAndCreateOrder: jest.fn(),
  getPaymentIntent: jest.fn(),
}));

jest.mock('../models/orderModel', () => ({
  claimOrderPlacedNotification: jest.fn(),
  findOrderByOrderId: jest.fn(),
  listCancelledOrdersDescending: jest.fn(),
  listDoneOrdersDescending: jest.fn(),
  listKitchenOrdersNewestFirst: jest.fn(),
  listOrdersByUid: jest.fn(),
  orderWithinRetention: jest.fn(() => true),
  transitionOrderToAccepted: jest.fn(),
  transitionOrderToCancelled: jest.fn(),
  transitionOrderToDone: jest.fn(),
}));

jest.mock('../config/env', () => ({
  getRazorpayKeyId: jest.fn(),
  getRazorpayKeySecret: jest.fn(),
  refundFeatureEnabled: jest.fn(() => false),
}));

jest.mock('./refundService', () => ({
  requestRefundForOrder: jest.fn(),
  refreshMissingRefundReferences: jest.fn(),
}));

jest.mock('../config/firebase', () => ({
  getCanteenFirestore: jest.fn(() => ({
    doc: jest.fn(() => ({
      get: jest.fn().mockResolvedValue({
        get: jest.fn().mockReturnValue(undefined),
      }),
    })),
    collection: jest.fn(() => ({
      doc: jest.fn(() => ({
        get: jest.fn().mockResolvedValue({
          exists: true,
          data: () => ({ uid: 'user-1', username: 'Chef' }),
        }),
      })),
    })),
  })),
}));

jest.mock('./notificationService', () => ({
  sendNewOrderToChefs: jest.fn(),
  sendOrderAcceptedNotification: jest.fn(),
  sendOrderCancelledNotification: jest.fn(),
  sendOrderCompletedNotification: jest.fn(),
  sendOrderPlacedUserNotification: jest.fn(),
}));

import {
  OrderValidationError,
  PaymentNotCapturedError,
  cancelOrder,
  confirmPaymentAndCreateOrder,
  createOrderForPaidIntent,
  listCancelledOrders,
  listCompletedOrders,
  listOrders,
  listPendingOrders,
  updateOrderStatus,
  resolvePaymentStatus,
} from './orderService';

import { requestRefundForOrder } from './refundService';

import type { OrderDocument } from '../types/order';

function pendingOrderDocument(orderId: string): OrderDocument {
  const doc: OrderDocument = {
    orderId,
    uid: 'user-1',
    userName: 'Asha',
    userPhone: '+916000000001',
    status: 'Confirmed',
    createdAt: '2026-08-24T04:00:00.000Z',
    items: [],
    amountPaise: 2000,
    currency: 'INR',
  };

  return Object.assign(doc, {
    razorpayOrderId: 'order_SECRET',
    razorpayPaymentId: 'pay_SECRET',
    refundId: 'rfnd_SECRET',
    refundStatus: 'processed',
    refundAmountPaise: 100,
    refundAttempts: 2,
    cancelledBy: 'admin',
    userNotifiedAt: '2026-08-24T04:01:00.000Z',
    expireAt: undefined,
  });
}

function doneOrderDocument(
  orderId: string,
  completedAt?: string,
): OrderDocument {
  return {
    ...pendingOrderDocument(orderId),
    status: 'Done',
    completedAt,
  };
}

function cancelledOrderDocument(
  orderId: string,
  cancelledAt?: string,
): OrderDocument {
  return {
    ...pendingOrderDocument(orderId),
    status: 'Cancelled',
    cancelledAt,
  };
}

const mockGetPaymentIntent = jest.mocked(getPaymentIntent);
const mockClaimIntent = jest.mocked(claimPaymentIntentAndCreateOrder);
const mockClaimOrderPlacedNotification = jest.mocked(
  claimOrderPlacedNotification,
);
const mockFindOrder = jest.mocked(findOrderByOrderId);
const mockListKitchen = jest.mocked(listKitchenOrdersNewestFirst);
const mockListDone = jest.mocked(listDoneOrdersDescending);
const mockTransitionToDone = jest.mocked(transitionOrderToDone);
const mockTransitionToAccepted = jest.mocked(transitionOrderToAccepted);
const mockTransitionToCancelled = jest.mocked(transitionOrderToCancelled);
const mockListOrdersByUid = jest.mocked(listOrdersByUid);
const mockGetKeyId = jest.mocked(getRazorpayKeyId);
const mockGetKeySecret = jest.mocked(getRazorpayKeySecret);
const mockRefundFeature = jest.mocked(refundFeatureEnabled);
const mockGetCanteenFirestore = jest.mocked(getCanteenFirestore);
const mockSendOrderPlacedUserNotification = jest.mocked(
  sendOrderPlacedUserNotification,
);
const mockSendNewOrderToChefs = jest.mocked(sendNewOrderToChefs);
const mockSendOrderAcceptedNotification = jest.mocked(
  sendOrderAcceptedNotification,
);
const mockSendOrderCompletedNotification = jest.mocked(
  sendOrderCompletedNotification,
);
const mockSendOrderCancelledNotification = jest.mocked(
  sendOrderCancelledNotification,
);
const mockRequestRefund = jest.mocked(requestRefundForOrder);
const mockWithinRetention = jest.mocked(orderWithinRetention);
const mockListCancelled = jest.mocked(listCancelledOrdersDescending);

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

const INTENT = {
  uid: 'user-1',
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  items: [
    {
      itemId: 'breakfast-aloo-paratha',
      name: 'Aloo Paratha',
      unitPriceRupees: 20,
      quantity: 2,
    },
    {
      itemId: 'drinks-lassi',
      name: 'Lassi',
      unitPriceRupees: 30,
      quantity: 1,
    },
  ],
  amountPaise: 7000,
  currency: 'INR' as const,
  status: 'pending' as const,
  createdAt: '2026-08-24T03:00:00.000Z',
};

function setupHappyPath(): void {
  mockGetKeySecret.mockReturnValue(SECRET);
  mockGetKeyId.mockReturnValue('rzp_test_key1234');
  mockGetPaymentIntent.mockResolvedValue(INTENT);

  mockClaimIntent.mockImplementation(
    async (_razorpayOrderId, _paymentId, buildOrder) => {
      const order = buildOrder('ORD-1234');
      return { kind: 'created', order, orderDocId: 'doc-1' };
    },
  );

  mockClaimOrderPlacedNotification.mockResolvedValue('claimed');
  mockSendOrderPlacedUserNotification.mockResolvedValue(undefined);
  mockSendNewOrderToChefs.mockResolvedValue(undefined);

  mockGetCanteenFirestore.mockReturnValue({
    doc: () => ({
      get: async () => ({
        get: jest.fn().mockReturnValue(undefined),
      }),
    }),
    collection: () => ({
      doc: () => ({
        get: async () => ({
          exists: true,
          data: () => ({
            uid: 'user-1',
            username: 'Chef',
          }),
        }),
        update: jest.fn().mockResolvedValue(undefined),
      }),
    }),
  } as unknown as ReturnType<typeof getCanteenFirestore>);
}

function setupProfileSnapshot(profile: {
  fullName?: string;
  phoneNumber?: string;
}): void {
  mockGetCanteenFirestore.mockReturnValue({
    doc: () => ({
      get: async () => ({
        get: jest.fn((key: string) =>
          key === 'fullName' ? profile.fullName : profile.phoneNumber,
        ),
      }),
    }),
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

function setupMissingUserDoc(): void {
  mockGetCanteenFirestore.mockReturnValue({
    doc: () => ({
      get: async () => ({
        get: jest.fn().mockReturnValue(undefined),
      }),
    }),
    collection: () => ({
      doc: () => ({
        get: async () => ({
          exists: false,
        }),
      }),
    }),
  } as unknown as ReturnType<typeof getCanteenFirestore>);
}

describe('orderService.confirmPaymentAndCreateOrder', () => {
  beforeEach(() => {
    mockGetPaymentIntent.mockReset();
    mockClaimIntent.mockReset();
    mockGetKeyId.mockReset();
    mockGetKeySecret.mockReset();
    mockGetCanteenFirestore.mockReset();
    mockClaimOrderPlacedNotification.mockReset();
    mockSendOrderPlacedUserNotification.mockReset();
    mockSendNewOrderToChefs.mockReset();

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'captured', id: 'pay_29QQoUBi66xm2f' }),
    }) as unknown as typeof fetch;
  });

  it('verifies a genuine signature and persists a Confirmed order from the intent snapshot', async () => {
    setupHappyPath();

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(result.order).toStrictEqual({
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: expect.any(String),
      autoCancelAt: expect.any(Object),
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
      razorpayOrderId: 'order_RB58MiP5SPFYyM',
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
    });

    expect(new Date(result.order.createdAt).toISOString()).toBe(
      result.order.createdAt,
    );

    expect(
      (result.order.autoCancelAt?.toMillis() ?? Number.NaN) -
        Date.parse(result.order.createdAt),
    ).toBe(AUTO_CANCEL_DELAY_MS);

    expect(mockClaimIntent).toHaveBeenCalledTimes(1);
    expect(mockClaimIntent).toHaveBeenCalledWith(
      'order_RB58MiP5SPFYyM',
      'pay_29QQoUBi66xm2f',
      expect.any(Function),
    );
  });

  it('awaits and fires the order-placed user notification once after the intent claim', async () => {
    setupHappyPath();

    await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(mockClaimIntent).toHaveBeenCalledTimes(1);
    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledTimes(1);
    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ORD-1234',
      }),
      undefined,
    );
    expect(mockSendNewOrderToChefs).toHaveBeenCalledTimes(1);
    expect(mockSendNewOrderToChefs).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ORD-1234',
      }),
      expect.objectContaining({
        uid: 'user-1',
      }),
    );
  });

  it('skips the user notification when another request already claimed it', async () => {
    setupHappyPath();
    mockClaimOrderPlacedNotification.mockResolvedValueOnce('not-eligible');

    await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(mockSendOrderPlacedUserNotification).not.toHaveBeenCalled();
    expect(mockSendNewOrderToChefs).toHaveBeenCalledTimes(1);
  });

  it('keeps the order successful when notification sending throws (FR-008)', async () => {
    setupHappyPath();

    mockSendOrderPlacedUserNotification.mockRejectedValue(
      new Error('fcm down'),
    );

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(result.order.status).toBe('Confirmed');
    expect(mockClaimIntent).toHaveBeenCalledTimes(1);
  });

  it('rejects a tampered signature with NO claim or persistence', async () => {
    setupHappyPath();

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor('order_OTHER', 'pay_OTHER'),
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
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
    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('rejects confirmation for a razorpay order that never produced a payment intent', async () => {
    mockGetKeySecret.mockReturnValue(SECRET);
    mockGetPaymentIntent.mockResolvedValue(null);

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('rejects confirmation when the intent belongs to a different user', async () => {
    mockGetKeySecret.mockReturnValue(SECRET);
    mockGetKeyId.mockReturnValue('rzp_test_key1234');
    mockGetPaymentIntent.mockResolvedValue({ ...INTENT, uid: 'other-user' });

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('returns the pre-existing order when a concurrent webhook already fulfilled the intent', async () => {
    setupHappyPath();

    const existing: OrderDocument = {
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [
        {
          itemId: 'breakfast-aloo-paratha',
          name: 'Aloo Paratha',
          unitPriceRupees: 20,
          quantity: 2,
          lineAmountPaise: 4000,
        },
      ],
      amountPaise: 4000,
      currency: 'INR',
      razorpayOrderId: 'order_RB58MiP5SPFYyM',
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
    };

    mockClaimIntent.mockResolvedValueOnce({
      kind: 'existing',
      order: existing,
      orderDocId: 'doc-1',
    });

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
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

  it('rejects a signature whose length differs from the expected one', async () => {
    mockGetKeySecret.mockReturnValue(SECRET);

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: 'deadbeef',
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
  });

  it('does not create an order when the payment verification HTTP call fails', async () => {
    setupHappyPath();

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toBeInstanceOf(PaymentNotCapturedError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('does not create an order when the verification reports a non-captured status', async () => {
    setupHappyPath();

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'created' }),
    }) as unknown as typeof fetch;

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toBeInstanceOf(PaymentNotCapturedError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('captures an authorized payment before creating the order', async () => {
    setupHappyPath();

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'pay_29QQoUBi66xm2f',
          order_id: 'order_RB58MiP5SPFYyM',
          amount: 7000,
          status: 'authorized',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'captured' }),
      }) as unknown as typeof fetch;

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(result.order.status).toBe('Confirmed');
    expect(mockClaimIntent).toHaveBeenCalledTimes(1);
  });

  it('does not create an order when an authorized payment cannot be captured', async () => {
    setupHappyPath();

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 'pay_29QQoUBi66xm2f',
          order_id: 'order_RB58MiP5SPFYyM',
          amount: 7000,
          status: 'authorized',
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: 'authorized' }),
      }) as unknown as typeof fetch;

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toBeInstanceOf(PaymentNotCapturedError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('does not create an order when the verification request is unreachable', async () => {
    setupHappyPath();

    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error('network down')) as unknown as typeof fetch;

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toBeInstanceOf(PaymentNotCapturedError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('does not create an order when the captured amount does not match the intent', async () => {
    setupHappyPath();

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'pay_29QQoUBi66xm2f',
        order_id: 'order_RB58MiP5SPFYyM',
        amount: 9999,
        status: 'captured',
      }),
    }) as unknown as typeof fetch;

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toBeInstanceOf(PaymentNotCapturedError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('does not create an order when razorpay keys are unavailable', async () => {
    mockGetKeySecret.mockReturnValue(SECRET);
    mockGetKeyId.mockImplementation(() => {
      throw new Error('credentials unavailable');
    });
    mockGetPaymentIntent.mockResolvedValue(INTENT);

    mockClaimIntent.mockImplementation(
      async (_razorpayOrderId, _paymentId, buildOrder) => {
        const order = buildOrder('ORD-1234');
        return { kind: 'created', order, orderDocId: 'doc-1' };
      },
    );

    mockGetCanteenFirestore.mockReturnValue({
      doc: () => ({
        get: async () => ({ get: jest.fn().mockReturnValue(undefined) }),
      }),
      collection: () => ({
        doc: () => ({
          get: async () => ({
            exists: true,
            data: () => ({ uid: 'user-1', username: 'Chef' }),
          }),
        }),
      }),
    } as unknown as ReturnType<typeof getCanteenFirestore>);

    global.fetch = jest.fn();

    await expect(
      confirmPaymentAndCreateOrder('user-1', {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      }),
    ).rejects.toBeInstanceOf(PaymentNotCapturedError);

    expect(global.fetch).not.toHaveBeenCalled();
    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('uses the stored profile name and phone when resolving the order customer', async () => {
    setupHappyPath();

    setupProfileSnapshot({
      fullName: '  Aisha Khan  ',
      phoneNumber: '9876543210',
    });

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(result.order.userName).toBe('Aisha Khan');
    expect(result.order.userPhone).toBe('+919876543210');
  });

  it('falls back to the email local part for the customer name', async () => {
    setupHappyPath();

    const result = await confirmPaymentAndCreateOrder(
      'user-1',
      {
        ...CONFIRMATION,
        razorpaySignature: signatureFor(
          CONFIRMATION.razorpayOrderId,
          CONFIRMATION.razorpayPaymentId,
        ),
      },
      'aisha@everest.engineering',
    );

    expect(result.order.userName).toBe('aisha');
  });

  it('falls back to the customer-supplied name and phone', async () => {
    setupHappyPath();

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
      customerName: 'Aisha Khan',
      customerPhone: '9876543210',
    });

    expect(result.order.userName).toBe('Aisha Khan');
    expect(result.order.userPhone).toBe('+919876543210');
  });

  it('normalizes a legacy +1 customer phone on the fallback path', async () => {
    setupHappyPath();

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
      customerName: 'Test User',
      customerPhone: '+19876543210',
    });

    expect(result.order.userPhone).toBe('+919876543210');
  });

  it('skips the placed notification when the user document is missing', async () => {
    setupHappyPath();
    setupMissingUserDoc();

    const result = await confirmPaymentAndCreateOrder('user-1', {
      ...CONFIRMATION,
      razorpaySignature: signatureFor(
        CONFIRMATION.razorpayOrderId,
        CONFIRMATION.razorpayPaymentId,
      ),
    });

    expect(result.order.status).toBe('Confirmed');
    expect(mockSendOrderPlacedUserNotification).not.toHaveBeenCalled();
    expect(mockSendNewOrderToChefs).not.toHaveBeenCalled();
  });
});

describe('orderService.resolvePaymentStatus', () => {
  beforeEach(() => {
    mockGetPaymentIntent.mockReset();
    mockClaimIntent.mockReset();
    mockGetKeyId.mockReset();
    mockGetKeySecret.mockReset();
    mockGetCanteenFirestore.mockReset();
    mockClaimOrderPlacedNotification.mockReset();
    mockSendOrderPlacedUserNotification.mockReset();
    mockSendNewOrderToChefs.mockReset();

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    }) as unknown as typeof fetch;
  });

  function setupResolve(intentStatus: 'pending' | 'fulfilled' | 'failed') {
    mockGetKeySecret.mockReturnValue(SECRET);
    mockGetKeyId.mockReturnValue('rzp_test_key1234');
    mockGetPaymentIntent.mockResolvedValue({
      ...INTENT,
      status: intentStatus,
    });

    mockClaimIntent.mockImplementation(
      async (_razorpayOrderId, _paymentId, buildOrder) => {
        const order = buildOrder('ORD-1234');
        return { kind: 'created', order, orderDocId: 'doc-1' };
      },
    );

    mockClaimOrderPlacedNotification.mockResolvedValue('claimed');
    mockSendOrderPlacedUserNotification.mockResolvedValue(undefined);
    mockSendNewOrderToChefs.mockResolvedValue(undefined);

    mockGetCanteenFirestore.mockReturnValue({
      doc: () => ({
        get: async () => ({
          get: jest.fn().mockReturnValue(undefined),
        }),
      }),
      collection: () => ({
        doc: () => ({
          get: async () => ({
            exists: true,
            data: () => ({
              uid: 'user-1',
              username: 'Chef',
            }),
          }),
          update: jest.fn().mockResolvedValue(undefined),
        }),
      }),
    } as unknown as ReturnType<typeof getCanteenFirestore>);
  }

  function razorpayPaymentsFetch(payments: unknown[]): void {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: payments }),
    }) as unknown as typeof fetch;
  }

  it('creates the order and resolves as paid when Razorpay reports a captured payment', async () => {
    setupResolve('pending');

    razorpayPaymentsFetch([
      {
        id: 'pay_29QQoUBi66xm2f',
        status: 'captured',
      },
    ]);

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({
      paid: true,
      orderId: 'order_RB58MiP5SPFYyM',
    });

    expect(mockClaimIntent).toHaveBeenCalledWith(
      'order_RB58MiP5SPFYyM',
      'pay_29QQoUBi66xm2f',
      expect.any(Function),
    );

    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledTimes(1);
    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ORD-1234',
      }),
      undefined,
    );
  });

  it('captures an authorized payment first, then creates the order', async () => {
    setupResolve('pending');

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 'pay_29QQoUBi66xm2f',
              status: 'authorized',
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: 'captured',
        }),
      }) as unknown as typeof fetch;

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({
      paid: true,
      orderId: 'order_RB58MiP5SPFYyM',
    });

    expect(mockClaimIntent).toHaveBeenCalledWith(
      'order_RB58MiP5SPFYyM',
      'pay_29QQoUBi66xm2f',
      expect.any(Function),
    );

    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledTimes(1);
    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ORD-1234',
      }),
      undefined,
    );
  });

  it('resolves as not paid when the capture of an authorized payment fails', async () => {
    setupResolve('pending');

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 'pay_29QQoUBi66xm2f',
              status: 'authorized',
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({}),
      }) as unknown as typeof fetch;

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({ paid: false });

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('resolves as not paid when no captured or authorized payment exists', async () => {
    setupResolve('pending');

    razorpayPaymentsFetch([
      {
        id: 'pay_79QOUBi66xm2f',
        status: 'failed',
      },
    ]);

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({ paid: false });

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('resolves as paid on an already-fulfilled intent and delivers the order-placed notification once', async () => {
    const existing: OrderDocument = {
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [
        {
          itemId: 'breakfast-aloo-paratha',
          name: 'Aloo Paratha',
          unitPriceRupees: 20,
          quantity: 2,
          lineAmountPaise: 4000,
        },
      ],
      amountPaise: 4000,
      currency: 'INR',
      razorpayOrderId: 'order_RB58MiP5SPFYyM',
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
    };

    mockClaimIntent.mockResolvedValueOnce({
      kind: 'existing',
      order: existing,
      orderDocId: 'doc-1',
    });

    setupResolve('fulfilled');

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({
      paid: true,
      orderId: 'order_RB58MiP5SPFYyM',
    });

    expect(mockClaimIntent).toHaveBeenCalledTimes(1);
    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledTimes(1);
    expect(mockSendOrderPlacedUserNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'ORD-1234',
      }),
      undefined,
    );
    expect(mockSendNewOrderToChefs).not.toHaveBeenCalled();
  });

  it('does not re-notify a user whose order already carried a delivered marker', async () => {
    const existing: OrderDocument = {
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: '2026-08-24T03:00:00.000Z',
      userNotifiedAt: '2026-08-24T03:05:00.000Z',
      items: [
        {
          itemId: 'breakfast-aloo-paratha',
          name: 'Aloo Paratha',
          unitPriceRupees: 20,
          quantity: 2,
          lineAmountPaise: 4000,
        },
      ],
      amountPaise: 4000,
      currency: 'INR',
      razorpayOrderId: 'order_RB58MiP5SPFYyM',
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
    };

    mockClaimIntent.mockResolvedValueOnce({
      kind: 'existing',
      order: existing,
      orderDocId: 'doc-1',
    });

    setupResolve('fulfilled');

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({
      paid: true,
      orderId: 'order_RB58MiP5SPFYyM',
    });

    expect(mockSendOrderPlacedUserNotification).not.toHaveBeenCalled();
  });

  it('resolves as not paid when the intent was marked failed', async () => {
    setupResolve('failed');

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({ paid: false });

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('rejects resolution for an unknown intent or another user', async () => {
    mockGetPaymentIntent.mockResolvedValue(null);

    await expect(
      resolvePaymentStatus('order_MISSING', 'user-1'),
    ).rejects.toBeInstanceOf(OrderValidationError);

    mockGetPaymentIntent.mockResolvedValue({
      ...INTENT,
      uid: 'other-user',
    });

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });

  it('rejects a missing razorpayOrderId', async () => {
    await expect(resolvePaymentStatus('', 'user-1')).rejects.toBeInstanceOf(
      OrderValidationError,
    );

    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
  });

  it('resolves as not paid when razorpay credentials are unavailable', async () => {
    setupResolve('pending');

    mockGetKeyId.mockImplementation(() => {
      throw new Error('credentials unavailable');
    });

    mockGetKeySecret.mockImplementation(() => {
      throw new Error('credentials unavailable');
    });

    global.fetch = jest.fn();

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({ paid: false });

    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('resolves as not paid when the payments fetch fails over HTTP', async () => {
    setupResolve('pending');

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({ paid: false });
  });

  it('resolves as not paid when the payments endpoint is unreachable', async () => {
    setupResolve('pending');

    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error('network down')) as unknown as typeof fetch;

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({ paid: false });
  });

  it('resolves as not paid when the capture call is unreachable', async () => {
    setupResolve('pending');

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 'pay_29QQoUBi66xm2f',
              status: 'authorized',
            },
          ],
        }),
      })
      .mockRejectedValueOnce(
        new Error('network down'),
      ) as unknown as typeof fetch;

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({ paid: false });
  });

  it('resolves as not paid when a razorpay payment is missing an id', async () => {
    setupResolve('pending');

    razorpayPaymentsFetch([
      {
        status: 'captured',
      },
    ]);

    await expect(
      resolvePaymentStatus('order_RB58MiP5SPFYyM', 'user-1'),
    ).resolves.toStrictEqual({ paid: false });

    expect(mockClaimIntent).not.toHaveBeenCalled();
  });
});

describe('orderService.listOrders', () => {
  beforeEach(() => {
    mockListOrdersByUid.mockReset();
    mockRefundFeature.mockReturnValue(false);
    mockWithinRetention.mockReturnValue(true);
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

    mockListOrdersByUid.mockResolvedValue([older, newer] as never);

    const result = await listOrders('user-1');

    expect(mockListOrdersByUid).toHaveBeenCalledWith('user-1');

    expect(result.orders.map((o) => o.orderId)).toStrictEqual([
      'ORD-2633',
      'ORD-1001',
    ]);
  });

  it('includes customer refund details and bank reference in order summaries', async () => {
    mockListOrdersByUid.mockResolvedValue([
      {
        ...pendingOrderDocument('ORD-REFUND'),
        status: 'Cancelled',
        refundStatus: 'processed',
        refundAmountPaise: 9000,
        refundId: 'rfnd_test123',
        refundBankReferenceNumber: 'UTR408712345678',
      },
    ]);

    const [order] = (await listOrders('user-1')).orders;

    expect(order).toMatchObject({
      status: 'Cancelled',
      refundStatus: 'processed',
      refundAmountPaise: 9000,
      refundBankReferenceNumber: 'UTR408712345678',
    });
    expect(order).not.toHaveProperty('refundId');
  });

  it('filters the ongoing view to Confirmed orders when refunds are off', async () => {
    const orders = [
      {
        orderId: 'ORD-1',
        status: 'Confirmed',
        createdAt: '2026-08-24T03:00:00.000Z',
      },
      {
        orderId: 'ORD-2',
        status: 'Accepted',
        createdAt: '2026-08-24T02:00:00.000Z',
      },
      {
        orderId: 'ORD-3',
        status: 'Done',
        createdAt: '2026-08-24T01:00:00.000Z',
      },
    ];

    mockListOrdersByUid.mockResolvedValue(orders as never);

    const result = await listOrders('user-1', { view: 'ongoing' });

    expect(result.orders.map((o) => o.orderId)).toStrictEqual(['ORD-1']);
  });

  it('includes Accepted and Cancelled orders in the ongoing view when refunds are on', async () => {
    mockRefundFeature.mockReturnValue(true);

    const orders = [
      {
        orderId: 'ORD-1',
        status: 'Confirmed',
        createdAt: '2026-08-24T03:00:00.000Z',
      },
      {
        orderId: 'ORD-2',
        status: 'Accepted',
        createdAt: '2026-08-24T02:00:00.000Z',
      },
      {
        orderId: 'ORD-3',
        status: 'Cancelled',
        createdAt: '2026-08-24T01:00:00.000Z',
      },
      {
        orderId: 'ORD-4',
        status: 'Done',
        createdAt: '2026-08-24T00:00:00.000Z',
      },
    ];

    mockListOrdersByUid.mockResolvedValue(orders as never);

    const result = await listOrders('user-1', { view: 'ongoing' });

    expect(result.orders.map((o) => o.orderId)).toStrictEqual([
      'ORD-1',
      'ORD-2',
      'ORD-3',
    ]);
  });

  it('filters the delivered view to retained Done orders', async () => {
    mockWithinRetention.mockImplementation(
      (order) => (order as { orderId?: string }).orderId !== 'ORD-2',
    );

    const orders = [
      {
        orderId: 'ORD-1',
        status: 'Done',
        createdAt: '2026-08-24T03:00:00.000Z',
      },
      {
        orderId: 'ORD-2',
        status: 'Done',
        createdAt: '2026-08-20T03:00:00.000Z',
      },
      {
        orderId: 'ORD-3',
        status: 'Confirmed',
        createdAt: '2026-08-24T01:00:00.000Z',
      },
    ];

    mockListOrdersByUid.mockResolvedValue(orders as never);

    const result = await listOrders('user-1', { view: 'delivered' });

    expect(result.orders.map((o) => o.orderId)).toStrictEqual(['ORD-1']);

    mockWithinRetention.mockReturnValue(true);
  });

  it('applies page and limit after sorting', async () => {
    const orders = ['ORD-1', 'ORD-2', 'ORD-3'].map((orderId, index) => ({
      orderId,
      status: 'Confirmed',
      createdAt: `2026-08-24T0${3 - index}:00:00.000Z`,
    }));

    mockListOrdersByUid.mockResolvedValue(orders as never);

    const result = await listOrders('user-1', {
      page: 2,
      limit: 1,
    });

    expect(result.orders.map((o) => o.orderId)).toStrictEqual(['ORD-2']);
  });

  it('returns ongoing and delivered counts alongside the view', async () => {
    const orders = [
      {
        orderId: 'ORD-1',
        status: 'Confirmed',
        createdAt: '2026-08-24T03:00:00.000Z',
      },
      {
        orderId: 'ORD-2',
        status: 'Done',
        createdAt: '2026-08-24T02:00:00.000Z',
      },
      {
        orderId: 'ORD-3',
        status: 'Done',
        createdAt: '2026-08-24T01:00:00.000Z',
      },
    ];

    mockListOrdersByUid.mockResolvedValue(orders as never);

    const result = await listOrders('user-1', {
      view: 'delivered',
    });

    expect(result.orders.map((o) => o.orderId)).toStrictEqual([
      'ORD-2',
      'ORD-3',
    ]);

    expect(result.counts).toStrictEqual({
      ongoing: 1,
      delivered: 2,
    });
  });

  it('keeps counts reflecting pagination in full', async () => {
    const orders = ['ORD-1', 'ORD-2', 'ORD-3'].map((orderId, index) => ({
      orderId,
      status: 'Confirmed',
      createdAt: `2026-08-24T0${3 - index}:00:00.000Z`,
    }));

    mockListOrdersByUid.mockResolvedValue(orders as never);

    const result = await listOrders('user-1', {
      view: 'ongoing',
      page: 2,
      limit: 1,
    });

    expect(result.orders.map((o) => o.orderId)).toStrictEqual(['ORD-2']);

    expect(result.counts).toStrictEqual({
      ongoing: 3,
      delivered: 0,
    });
  });

  it('omits counts when no view is requested', async () => {
    mockListOrdersByUid.mockResolvedValue([] as never);

    const result = await listOrders('user-1');

    expect(result).toStrictEqual({
      orders: [],
    });
  });
});

describe('orderService.listPendingOrders (kitchen queue)', () => {
  beforeEach(() => {
    mockListKitchen.mockReset();
  });

  it('returns the newest-first pending queue from the model', async () => {
    const first = pendingOrderDocument('ORD-1111');
    const second = pendingOrderDocument('ORD-2222');

    mockListKitchen.mockResolvedValue([first, second]);

    const result = await listPendingOrders();

    expect(mockListKitchen).toHaveBeenCalledTimes(1);
    expect(result.orders.map((o) => o.orderId)).toStrictEqual([
      'ORD-1111',
      'ORD-2222',
    ]);
  });

  it('strips payment and refund internals from the pending queue', async () => {
    mockListKitchen.mockResolvedValue([pendingOrderDocument('ORD-1111')]);

    const result = await listPendingOrders();
    const [order] = result.orders;

    expect(order).not.toHaveProperty('razorpayOrderId');
    expect(order).not.toHaveProperty('razorpayPaymentId');
    expect(order).not.toHaveProperty('refundId');
    expect(order).not.toHaveProperty('refundStatus');
    expect(order).not.toHaveProperty('cancelledBy');
    expect(order).not.toHaveProperty('expireAt');
    expect(order).not.toHaveProperty('userNotifiedAt');
  });
});

describe('orderService.listCompletedOrders (kitchen delivered history)', () => {
  beforeEach(() => {
    mockListDone.mockReset();
    mockWithinRetention.mockReset();
    mockWithinRetention.mockImplementation(() => true);
  });

  it('returns the completed orders from the model', async () => {
    const done = doneOrderDocument('ORD-3333');

    mockListDone.mockResolvedValue([done]);

    const result = await listCompletedOrders();

    expect(mockListDone).toHaveBeenCalledTimes(1);
    expect(result.orders.map((o) => o.orderId)).toStrictEqual(['ORD-3333']);
    expect(result.orders[0]?.status).toBe('Done');
  });

  it('keeps only orders still inside the 72h retention window', async () => {
    const fresh = doneOrderDocument('ORD-3333', 'RECENT');
    const stale = doneOrderDocument('ORD-4444', 'OLD');

    mockListDone.mockResolvedValue([fresh, stale]);

    mockWithinRetention.mockImplementation(
      (order) => order.completedAt === 'RECENT',
    );

    const result = await listCompletedOrders();

    expect(result.orders.map((o) => o.orderId)).toStrictEqual(['ORD-3333']);
    expect(mockWithinRetention).toHaveBeenCalledWith(fresh);
    expect(mockWithinRetention).toHaveBeenCalledWith(stale);
  });

  it('strips payment and refund internals from the completed queue', async () => {
    mockListDone.mockResolvedValue([doneOrderDocument('ORD-3333')]);

    const [order] = (await listCompletedOrders()).orders;

    expect(order).not.toHaveProperty('razorpayPaymentId');
    expect(order).not.toHaveProperty('refundId');
    expect(order).not.toHaveProperty('expireAt');
  });
});

describe('orderService.listCancelledOrders (kitchen cancelled history)', () => {
  beforeEach(() => {
    mockListCancelled.mockReset();
  });

  it('returns cancelled orders from the model', async () => {
    mockListCancelled.mockResolvedValue([
      cancelledOrderDocument('ORD-5555', 'RECENT'),
    ]);

    const result = await listCancelledOrders();
    const [order] = result.orders;

    expect(mockListCancelled).toHaveBeenCalledTimes(1);
    expect(result.orders).toHaveLength(1);
    expect(order?.orderId).toBe('ORD-5555');
    expect(order?.status).toBe('Cancelled');
    expect(order?.cancelledAt).toBe('RECENT');
  });

  it('returns all cancelled orders regardless of age', async () => {
    mockListCancelled.mockResolvedValue([
      cancelledOrderDocument('ORD-5555', 'RECENT'),
      cancelledOrderDocument('ORD-6666', 'OLD'),
    ]);

    const result = await listCancelledOrders();

    expect(result.orders.map((o) => o.orderId)).toStrictEqual([
      'ORD-5555',
      'ORD-6666',
    ]);
  });

  it('never exposes payment or refund internals to the chef', async () => {
    mockListCancelled.mockResolvedValue([
      cancelledOrderDocument('ORD-5555', 'RECENT'),
    ]);

    const [order] = (await listCancelledOrders()).orders;

    expect(order).not.toHaveProperty('razorpayOrderId');
    expect(order).not.toHaveProperty('razorpayPaymentId');
    expect(order).not.toHaveProperty('refundId');
    expect(order).not.toHaveProperty('refundStatus');
    expect(order).not.toHaveProperty('refundAmountPaise');
    expect(order).not.toHaveProperty('refundAttempts');
    expect(order).not.toHaveProperty('cancelledBy');
    expect(order).not.toHaveProperty('expireAt');
    expect(order).not.toHaveProperty('userNotifiedAt');

    const overTheWire = JSON.parse(JSON.stringify(order)) as Record<
      string,
      unknown
    >;

    expect(Object.keys(overTheWire).sort()).toStrictEqual([
      'amountPaise',
      'cancelledAt',
      'createdAt',
      'currency',
      'items',
      'orderId',
      'status',
      'uid',
      'userName',
      'userPhone',
    ]);
  });
});

describe('orderService.updateOrderStatus (016 chef accept)', () => {
  beforeEach(() => {
    mockFindOrder.mockReset();
    mockTransitionToAccepted.mockReset();
    mockSendOrderCompletedNotification.mockReset();
  });

  it('accepts {status:"Accepted"} and returns the accepted order', async () => {
    const accepted = {
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Accepted' as const,
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [] as never[],
      amountPaise: 2000,
      currency: 'INR' as const,
    };

    mockTransitionToAccepted.mockResolvedValue('updated');

    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: accepted,
    } as never);

    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Accepted',
      }),
    ).resolves.toStrictEqual({
      kind: 'ok',
      order: accepted,
    });

    expect(mockTransitionToAccepted).toHaveBeenCalledWith('ORD-1234');
  });

  it('rejects extra keys alongside Accepted', async () => {
    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Accepted',
        extra: true,
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockTransitionToAccepted).not.toHaveBeenCalled();
  });

  it('maps a missing order to the not-found outcome', async () => {
    mockTransitionToAccepted.mockResolvedValue('missing');

    await expect(
      updateOrderStatus('ORD-9999', {
        status: 'Accepted',
      }),
    ).resolves.toStrictEqual({
      kind: 'not-found',
    });
  });

  it('maps a lost accept race to the conflict outcome', async () => {
    mockTransitionToAccepted.mockResolvedValue('conflict');

    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Accepted',
      }),
    ).resolves.toStrictEqual({
      kind: 'conflict',
    });
  });

  it('never fires the completion notification on accept', async () => {
    mockTransitionToAccepted.mockResolvedValue('updated');

    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: {
        orderId: 'ORD-1234',
        uid: 'user-1',
        status: 'Accepted',
      },
    } as never);

    await updateOrderStatus('ORD-1234', {
      status: 'Accepted',
    });

    expect(mockSendOrderCompletedNotification).not.toHaveBeenCalled();
  });
});

describe('orderService.cancelOrder (016 refund cancellation)', () => {
  const CONFIRMED = {
    orderId: 'ORD-1234',
    uid: 'user-1',
    status: 'Confirmed' as const,
    createdAt: '2026-08-24T03:00:00.000Z',
    items: [] as never[],
    amountPaise: 2000,
    currency: 'INR' as const,
    razorpayPaymentId: 'pay_1',
  };

  beforeEach(() => {
    mockFindOrder.mockReset();
    mockTransitionToCancelled.mockReset();
    mockRequestRefund.mockReset();
    mockSendOrderCancelledNotification.mockReset();
  });

  it('maps an unknown order to not-found without attempting a transition', async () => {
    mockFindOrder.mockResolvedValue(null as never);

    await expect(
      cancelOrder('ORD-9999', 'user-1', false),
    ).resolves.toStrictEqual({
      kind: 'not-found',
    });

    expect(mockTransitionToCancelled).not.toHaveBeenCalled();
  });

  it('rejects a caller who is neither the owner nor a chef', async () => {
    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: CONFIRMED,
    } as never);

    await expect(
      cancelOrder('ORD-1234', 'other-user', false),
    ).resolves.toStrictEqual({
      kind: 'forbidden',
    });

    expect(mockTransitionToCancelled).not.toHaveBeenCalled();
  });

  it.each(['Accepted', 'Done', 'Cancelled'] as const)(
    'refuses to cancel a %s order',
    async (status) => {
      mockFindOrder.mockResolvedValue({
        id: 'doc-1',
        data: {
          ...CONFIRMED,
          status,
        },
      } as never);

      await expect(
        cancelOrder('ORD-1234', 'user-1', false),
      ).resolves.toStrictEqual({
        kind: 'conflict',
      });

      expect(mockTransitionToCancelled).not.toHaveBeenCalled();
      expect(mockRequestRefund).not.toHaveBeenCalled();
    },
  );

  it('reports unrefundable when the order has no payment reference', async () => {
    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: {
        ...CONFIRMED,
        razorpayPaymentId: undefined,
      },
    } as never);

    await expect(
      cancelOrder('ORD-1234', 'user-1', false),
    ).resolves.toStrictEqual({
      kind: 'unrefundable',
    });

    expect(mockTransitionToCancelled).not.toHaveBeenCalled();
  });

  it('cancels as the owner, records the actor, and queues the refund', async () => {
    mockFindOrder.mockResolvedValueOnce({
      id: 'doc-1',
      data: CONFIRMED,
    } as never);

    mockTransitionToCancelled.mockResolvedValue('updated');
    mockRequestRefund.mockResolvedValue({
      kind: 'processed',
    } as never);

    mockFindOrder.mockResolvedValueOnce({
      id: 'doc-1',
      data: {
        ...CONFIRMED,
        status: 'Cancelled',
        cancelledBy: 'user',
      },
    } as never);

    const result = await cancelOrder('ORD-1234', 'user-1', false);

    expect(mockTransitionToCancelled).toHaveBeenCalledWith('ORD-1234', 'user');

    expect(mockRequestRefund).toHaveBeenCalledWith('ORD-1234');

    expect(result).toStrictEqual({
      kind: 'ok',
      order: {
        ...CONFIRMED,
        status: 'Cancelled',
        cancelledBy: 'user',
      },
    });
  });

  it('records the chef as the actor when a chef cancels', async () => {
    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: CONFIRMED,
    } as never);

    mockTransitionToCancelled.mockResolvedValue('updated');

    mockRequestRefund.mockResolvedValue({
      kind: 'pending',
    } as never);

    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: CONFIRMED,
    } as never);

    await cancelOrder('ORD-1234', 'chef-1', true);

    expect(mockTransitionToCancelled).toHaveBeenCalledWith('ORD-1234', 'chef');
  });

  it('still reports success when the refund request throws', async () => {
    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: CONFIRMED,
    } as never);

    mockTransitionToCancelled.mockResolvedValue('updated');
    mockRequestRefund.mockRejectedValue(new Error('razorpay down'));

    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: CONFIRMED,
    } as never);

    const result = await cancelOrder('ORD-1234', 'user-1', false);

    expect(result.kind).toBe('ok');
  });

  it('maps a lost cancellation race to the conflict outcome', async () => {
    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: CONFIRMED,
    } as never);

    mockTransitionToCancelled.mockResolvedValue('conflict');

    await expect(
      cancelOrder('ORD-1234', 'user-1', false),
    ).resolves.toStrictEqual({
      kind: 'conflict',
    });

    expect(mockRequestRefund).not.toHaveBeenCalled();
  });

  it('maps a missing order discovered at transition time to not-found', async () => {
    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: CONFIRMED,
    } as never);

    mockTransitionToCancelled.mockResolvedValue('missing');

    await expect(
      cancelOrder('ORD-1234', 'user-1', false),
    ).resolves.toStrictEqual({
      kind: 'not-found',
    });
  });

  describe('cancellation notification', () => {
    it('tells the Chef once when the owner cancels, recording the actor', async () => {
      mockFindOrder.mockResolvedValue({
        id: 'doc-1',
        data: CONFIRMED,
      } as never);
      mockTransitionToCancelled.mockResolvedValue('updated');
      mockRequestRefund.mockResolvedValue({ kind: 'pending' } as never);

      await cancelOrder('ORD-1234', 'user-1', false);

      expect(mockSendOrderCancelledNotification).toHaveBeenCalledTimes(1);
      const notified = mockSendOrderCancelledNotification.mock
        .calls[0]![0] as OrderDocument;
      expect(notified.orderId).toBe('ORD-1234');
      expect(notified.uid).toBe('user-1');
      expect(notified.status).toBe('Cancelled');
      expect(notified.cancelledBy).toBe('user');
      expect(notified.cancelledAt).toEqual(expect.any(String));
    });

    it('tells the customer once when a Chef cancels', async () => {
      mockFindOrder.mockResolvedValue({
        id: 'doc-1',
        data: CONFIRMED,
      } as never);
      mockTransitionToCancelled.mockResolvedValue('updated');
      mockRequestRefund.mockResolvedValue({ kind: 'pending' } as never);

      await cancelOrder('ORD-1234', 'chef-1', true);

      expect(mockSendOrderCancelledNotification).toHaveBeenCalledTimes(1);
      const notified = mockSendOrderCancelledNotification.mock
        .calls[0]![0] as OrderDocument;
      expect(notified.cancelledBy).toBe('chef');
      expect(notified.uid).toBe('user-1');
    });

    it('notifies before the refund is requested so the Chef is not blocked on Razorpay', async () => {
      mockFindOrder.mockResolvedValue({
        id: 'doc-1',
        data: CONFIRMED,
      } as never);
      mockTransitionToCancelled.mockResolvedValue('updated');
      const order: string[] = [];
      mockSendOrderCancelledNotification.mockImplementation(async () => {
        order.push('notify');
      });
      mockRequestRefund.mockImplementation(async () => {
        order.push('refund');
        return { kind: 'processed' } as never;
      });

      await cancelOrder('ORD-1234', 'user-1', false);

      expect(order).toStrictEqual(['notify', 'refund']);
    });

    it.each([
      ['missing', 'not-found'],
      ['conflict', 'conflict'],
      ['already-cancelled', 'conflict'],
    ] as const)(
      'sends nothing when the transition resolves to %s',
      async (transition, expected) => {
        mockFindOrder.mockResolvedValue({
          id: 'doc-1',
          data: CONFIRMED,
        } as never);
        mockTransitionToCancelled.mockResolvedValue(transition);

        await expect(
          cancelOrder('ORD-1234', 'user-1', false),
        ).resolves.toStrictEqual({ kind: expected });

        expect(mockSendOrderCancelledNotification).not.toHaveBeenCalled();
      },
    );

    it('sends nothing when the caller is not the owner nor a Chef', async () => {
      mockFindOrder.mockResolvedValue({
        id: 'doc-1',
        data: CONFIRMED,
      } as never);

      await cancelOrder('ORD-1234', 'other-user', false);

      expect(mockSendOrderCancelledNotification).not.toHaveBeenCalled();
    });

    it('sends nothing when the order cannot be refunded', async () => {
      mockFindOrder.mockResolvedValue({
        id: 'doc-1',
        data: { ...CONFIRMED, razorpayPaymentId: undefined },
      } as never);

      await cancelOrder('ORD-1234', 'user-1', false);

      expect(mockSendOrderCancelledNotification).not.toHaveBeenCalled();
    });

    it('still cancels and refunds when the notification throws', async () => {
      mockFindOrder.mockResolvedValueOnce({
        id: 'doc-1',
        data: CONFIRMED,
      } as never);
      mockTransitionToCancelled.mockResolvedValue('updated');
      mockSendOrderCancelledNotification.mockRejectedValue(
        new Error('fcm unavailable'),
      );
      mockRequestRefund.mockResolvedValue({ kind: 'processed' } as never);
      mockFindOrder.mockResolvedValueOnce({
        id: 'doc-1',
        data: { ...CONFIRMED, status: 'Cancelled', cancelledBy: 'user' },
      } as never);

      const result = await cancelOrder('ORD-1234', 'user-1', false);

      expect(result.kind).toBe('ok');
      expect(mockRequestRefund).toHaveBeenCalledWith('ORD-1234');
    });
  });
});

describe('orderService.updateOrderStatus (Done path)', () => {
  beforeEach(() => {
    mockFindOrder.mockReset();
    mockTransitionToDone.mockReset();
    mockSendOrderCompletedNotification.mockReset();
  });

  it('rejects bodies that are not exactly {status:"Done"}', async () => {
    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Confirmed',
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    await expect(updateOrderStatus('ORD-1234', {})).rejects.toBeInstanceOf(
      OrderValidationError,
    );

    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Done',
        extra: true,
      }),
    ).rejects.toBeInstanceOf(OrderValidationError);

    expect(mockTransitionToDone).not.toHaveBeenCalled();
  });

  it('maps a missing order to the not-found outcome', async () => {
    mockTransitionToDone.mockResolvedValue('missing');

    await expect(
      updateOrderStatus('ORD-9999', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'not-found',
    });

    expect(mockTransitionToDone).toHaveBeenCalledWith('ORD-9999');
  });

  it('maps an already-done order to the conflict outcome', async () => {
    mockTransitionToDone.mockResolvedValue('already-done');

    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'conflict',
    });
  });

  it('returns the completed order on success', async () => {
    mockTransitionToDone.mockResolvedValue('updated');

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
      updateOrderStatus('ORD-1234', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'ok',
      order: completed,
    });
  });

  it('triggers the completion notification on the first successful transition', async () => {
    mockTransitionToDone.mockResolvedValue('updated');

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

    await updateOrderStatus('ORD-1234', {
      status: 'Done',
    });

    expect(mockSendOrderCompletedNotification).toHaveBeenCalledTimes(1);
    expect(mockSendOrderCompletedNotification).toHaveBeenCalledWith(completed);
  });

  it('does not notify when the order is missing', async () => {
    mockTransitionToDone.mockResolvedValue('missing');

    await expect(
      updateOrderStatus('ORD-9999', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'not-found',
    });

    expect(mockSendOrderCompletedNotification).not.toHaveBeenCalled();
  });

  it('does not notify (no duplicate) when the order is already done', async () => {
    mockTransitionToDone.mockResolvedValue('already-done');

    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'conflict',
    });

    expect(mockSendOrderCompletedNotification).not.toHaveBeenCalled();
  });

  it('keeps the order Done even when the notification send fails', async () => {
    mockTransitionToDone.mockResolvedValue('updated');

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
      updateOrderStatus('ORD-1234', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'ok',
      order: completed,
    });

    expect(mockSendOrderCompletedNotification).toHaveBeenCalledTimes(1);
  });

  it('returns a synthetic Done order when the transition wins but the doc vanished', async () => {
    mockTransitionToDone.mockResolvedValue('updated');
    mockFindOrder.mockResolvedValue(null as never);

    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Done',
      }),
    ).resolves.toStrictEqual({
      kind: 'ok',
      order: {
        orderId: 'ORD-1234',
        status: 'Done',
      },
    });

    expect(mockSendOrderCompletedNotification).not.toHaveBeenCalled();
  });
});

describe('orderService.updateOrderStatus (accept notifications)', () => {
  beforeEach(() => {
    mockFindOrder.mockReset();
    mockTransitionToAccepted.mockReset();
    mockSendOrderAcceptedNotification.mockReset();
  });

  it('does not notify when the order was not found', async () => {
    mockTransitionToAccepted.mockResolvedValue('missing');

    await expect(
      updateOrderStatus('ORD-9999', {
        status: 'Accepted',
      }),
    ).resolves.toStrictEqual({
      kind: 'not-found',
    });

    expect(mockTransitionToAccepted).toHaveBeenCalledWith('ORD-9999');
    expect(mockSendOrderAcceptedNotification).not.toHaveBeenCalled();
  });

  it('notifies the user so the customer screen can show Preparing', async () => {
    mockTransitionToAccepted.mockResolvedValue('updated');

    const accepted = {
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Accepted' as const,
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [] as never[],
      amountPaise: 2000,
      currency: 'INR' as const,
    };

    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: accepted,
    } as never);

    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Accepted',
      }),
    ).resolves.toStrictEqual({
      kind: 'ok',
      order: accepted,
    });

    expect(mockSendOrderAcceptedNotification).toHaveBeenCalledTimes(1);
    expect(mockSendOrderAcceptedNotification).toHaveBeenCalledWith(accepted);
  });

  it('keeps the order Accepted even when the notification send fails', async () => {
    mockTransitionToAccepted.mockResolvedValue('updated');

    const accepted = {
      orderId: 'ORD-1234',
      uid: 'user-1',
      status: 'Accepted' as const,
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [] as never[],
      amountPaise: 2000,
      currency: 'INR' as const,
    };

    mockFindOrder.mockResolvedValue({
      id: 'doc-1',
      data: accepted,
    } as never);

    mockSendOrderAcceptedNotification.mockRejectedValue(new Error('fcm down'));

    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Accepted',
      }),
    ).resolves.toStrictEqual({
      kind: 'ok',
      order: accepted,
    });
  });

  it('returns a synthetic Accepted order when the transition wins but the doc vanished', async () => {
    mockTransitionToAccepted.mockResolvedValue('updated');
    mockFindOrder.mockResolvedValue(null as never);

    await expect(
      updateOrderStatus('ORD-1234', {
        status: 'Accepted',
      }),
    ).resolves.toStrictEqual({
      kind: 'ok',
      order: {
        orderId: 'ORD-1234',
        status: 'Accepted',
      },
    });

    expect(mockSendOrderAcceptedNotification).not.toHaveBeenCalled();
  });
});

describe('orderService.createOrderForPaidIntent cooking requests', () => {
  beforeEach(() => {
    mockGetPaymentIntent.mockReset();
    mockClaimIntent.mockReset();
    mockGetKeyId.mockReset();
    mockGetKeySecret.mockReset();
    mockGetCanteenFirestore.mockReset();
    mockClaimOrderPlacedNotification.mockReset();
    mockSendOrderPlacedUserNotification.mockReset();
    mockSendNewOrderToChefs.mockReset();
  });

  it('copies the cooking request onto the order itself, not a line', async () => {
    setupHappyPath();

    const intent = {
      ...INTENT,
      cookingRequest: 'less spicy, no onions',
    };

    const { order } = await createOrderForPaidIntent({
      intent,
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
    });

    expect(order.cookingRequest).toBe('less spicy, no onions');

    for (const line of order.items) {
      expect('cookingRequest' in line).toBe(false);
    }

    expect(order.amountPaise).toBe(7000);
  });

  it('omits the cookingRequest key entirely when the intent carries none', async () => {
    setupHappyPath();

    const { order } = await createOrderForPaidIntent({
      intent: INTENT,
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
    });

    expect('cookingRequest' in order).toBe(false);
    expect(order.items).toHaveLength(2);
  });

  it('computes the identical amountPaise with and without a request', async () => {
    setupHappyPath();

    const withRequest = await createOrderForPaidIntent({
      intent: {
        ...INTENT,
        cookingRequest: 'less spicy',
      },
      razorpayPaymentId: 'pay_with_request',
    });

    const withoutRequest = await createOrderForPaidIntent({
      intent: INTENT,
      razorpayPaymentId: 'pay_without_request',
    });

    expect(withRequest.order.amountPaise).toBe(
      withoutRequest.order.amountPaise,
    );

    expect(withoutRequest.order.amountPaise).toBe(7000);
  });
});
