import {
  PAYMENT_INTENT_TTL_HOURS,
  PaymentIntentFulfilledError,
  PaymentIntentMissingError,
  PaymentIntentRejectedError,
  claimPaymentIntentAndCreateOrder,
  createPaymentIntent,
  getPaymentIntent,
  markPaymentIntentFailed,
} from './paymentIntentModel';
import { mintOrderId } from './orderModel';
import type { PaymentIntent } from '../types/payments';
import type { OrderDocument } from '../types/order';

jest.mock('firebase-admin/firestore', () => {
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
  return { Timestamp };
});

const mockCollection = jest.fn();
const mockRunTransaction = jest.fn();

jest.mock('../config/firebase', () => ({
  getCanteenFirestore: () => ({
    collection: mockCollection,
    runTransaction: mockRunTransaction,
  }),
}));

jest.mock('./orderModel', () => ({
  mintOrderId: jest.fn(),
}));

const mockMintOrderId = jest.mocked(mintOrderId);

type MockClaimTx = { get: jest.Mock; set: jest.Mock; update: jest.Mock };

const INTENT: PaymentIntent = {
  uid: 'user-1',
  razorpayOrderId: 'order_ABC',
  items: [
    {
      itemId: 'item-1',
      name: 'Vada Pav',
      unitPriceRupees: 15,
      quantity: 2,
    },
  ],
  amountPaise: 3000,
  currency: 'INR',
  status: 'pending',
  createdAt: '2026-08-24T03:00:00.000Z',
};

function mockIntentDoc(overrides: Record<string, unknown> = {}) {
  const set = jest.fn().mockResolvedValue(undefined);
  const update = jest.fn().mockResolvedValue(undefined);
  const get = jest.fn().mockResolvedValue({
    exists: true,
    data: () => ({ ...INTENT, ...overrides }),
  });
  mockCollection.mockReturnValue({
    doc: jest.fn().mockReturnValue({ set, update, get }),
  });
  return { set, update, get };
}

function mockNoIntentDoc() {
  const get = jest.fn().mockResolvedValue({ exists: false, data: undefined });
  mockCollection.mockReturnValue({
    doc: jest.fn().mockReturnValue({ set: jest.fn(), update: jest.fn(), get }),
  });
  return get;
}

beforeEach(() => {
  mockCollection.mockReset();
  mockRunTransaction.mockReset();
  mockMintOrderId.mockReset();
});

describe('paymentIntentModel', () => {
  describe('createPaymentIntent', () => {
    it('persists the intent with a 72h TTL expireAt', async () => {
      const { set } = mockIntentDoc();
      const now = Date.now();

      await createPaymentIntent(INTENT);

      const [data] = set.mock.calls[0] as unknown as [Record<string, unknown>];
      expect(data).toMatchObject({
        uid: 'user-1',
        razorpayOrderId: 'order_ABC',
        amountPaise: 3000,
        currency: 'INR',
        status: 'pending',
      });
      const expireSeconds = (data.expireAt as { seconds: number }).seconds;
      const nowSeconds = Math.floor(now / 1000);
      expect(expireSeconds).toBeGreaterThanOrEqual(nowSeconds + 71 * 60 * 60);
      expect(expireSeconds).toBeLessThanOrEqual(nowSeconds + 73 * 60 * 60);
      expect(data.expireAt && 'seconds' in (data.expireAt as object)).toBe(
        true,
      );
      expect(PAYMENT_INTENT_TTL_HOURS).toBe(72);
    });
  });

  describe('getPaymentIntent', () => {
    it('returns the intent when the doc exists', async () => {
      mockIntentDoc();

      const intent = await getPaymentIntent('order_ABC');

      expect(intent).toMatchObject({
        razorpayOrderId: 'order_ABC',
        uid: 'user-1',
      });
    });

    it('returns null when the doc does not exist', async () => {
      mockNoIntentDoc();

      await expect(getPaymentIntent('order_ABC')).resolves.toBeNull();
    });
  });

  describe('markPaymentIntentFailed', () => {
    it('marks the intent failed with the payment id and reason', async () => {
      const { update } = mockIntentDoc();

      await markPaymentIntentFailed(
        'order_ABC',
        'pay_1',
        'webhook payment.failed',
      );

      expect(update).toHaveBeenCalledWith({
        status: 'failed',
        razorpayPaymentId: 'pay_1',
        failedReason: 'webhook payment.failed',
      });
    });
  });

  describe('claimPaymentIntentAndCreateOrder', () => {
    const buildOrder = (orderId: string): OrderDocument => ({
      orderId,
      uid: 'user-1',
      status: 'Confirmed',
      createdAt: '2026-08-24T03:00:00.000Z',
      items: [],
      amountPaise: 3000,
      currency: 'INR',
    });

    function makeClaimTx(options: {
      intentData: object;
      intentExists?: boolean;
      orderData?: object;
      orderExists?: boolean;
    }) {
      const reads: Array<{ ref: unknown; data: unknown }> = [];
      const txSet = jest.fn();
      const txUpdate = jest.fn();
      const txGet = jest.fn(async (ref: unknown) => {
        const isFirstRead = reads.length === 0;
        reads.push({
          ref,
          data: isFirstRead ? options.intentData : options.orderData,
        });
        if (isFirstRead) {
          return options.intentExists === false
            ? { exists: false, data: undefined }
            : { exists: true, data: () => options.intentData };
        }
        return options.orderExists === false
          ? { exists: false, data: undefined }
          : {
              exists: true,
              data: () => options.orderData ?? options.intentData,
            };
      });
      return { txGet, txSet, txUpdate };
    }

    it('creates the order and flips the intent in a single transaction', async () => {
      mockIntentDoc();
      mockMintOrderId.mockResolvedValue('ORD-1234');
      const { txGet, txSet, txUpdate } = makeClaimTx({ intentData: INTENT });
      mockRunTransaction.mockImplementation(
        async (fn: (tx: MockClaimTx) => Promise<unknown>) => {
          return fn({ get: txGet, set: txSet, update: txUpdate });
        },
      );

      const result = await claimPaymentIntentAndCreateOrder(
        'order_ABC',
        'pay_1',
        buildOrder,
      );

      expect(result.kind).toBe('created');
      expect(result.order.orderId).toBe('ORD-1234');
      expect(mockMintOrderId).toHaveBeenCalledTimes(1);
      expect(txGet).toHaveBeenCalledTimes(1);
      expect(txSet).toHaveBeenCalledTimes(1);
      expect(txUpdate).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          status: 'fulfilled',
          razorpayPaymentId: 'pay_1',
          orderId: 'ORD-1234',
        }),
      );
    });

    it('rejects when the intent document exists but carries no data', async () => {
      mockIntentDoc();
      mockMintOrderId.mockResolvedValue('ORD-1234');
      const { txGet, txUpdate } = makeClaimTx({
        intentData: undefined as never,
      });
      mockRunTransaction.mockImplementation(
        async (fn: (tx: MockClaimTx) => Promise<unknown>) => {
          return fn({ get: txGet, set: jest.fn(), update: txUpdate });
        },
      );

      await expect(
        claimPaymentIntentAndCreateOrder('order_ABC', 'pay_1', buildOrder),
      ).rejects.toBeInstanceOf(PaymentIntentMissingError);
    });

    it('returns the existing order (idempotent) when a concurrent claim already fulfilled the intent', async () => {
      mockIntentDoc({ status: 'fulfilled', orderDocId: 'order-doc-1' });

      const existing = {
        orderId: 'ORD-1234',
        uid: 'user-1',
        status: 'Confirmed',
      };
      const { txGet, txSet, txUpdate } = makeClaimTx({
        intentData: {
          ...INTENT,
          status: 'fulfilled',
          orderDocId: 'order-doc-1',
        },
        orderData: existing,
      });
      mockRunTransaction.mockImplementation(
        async (fn: (tx: MockClaimTx) => Promise<unknown>) => {
          return fn({ get: txGet, set: txSet, update: txUpdate });
        },
      );

      const result = await claimPaymentIntentAndCreateOrder(
        'order_ABC',
        'pay_1',
        buildOrder,
      );

      expect(result.kind).toBe('existing');
      expect(result.order).toStrictEqual(existing);
      expect(result.orderDocId).toBe('order-doc-1');
      expect(txSet).not.toHaveBeenCalled();
      expect(txUpdate).not.toHaveBeenCalled();
    });

    it('throws PaymentIntentMissingError when the intent doc vanished', async () => {
      mockNoIntentDoc();
      const { txGet } = makeClaimTx({
        intentData: INTENT,
        intentExists: false,
      });
      mockRunTransaction.mockImplementation(
        async (fn: (tx: MockClaimTx) => Promise<unknown>) => {
          return fn({ get: txGet, set: jest.fn(), update: jest.fn() });
        },
      );

      await expect(
        claimPaymentIntentAndCreateOrder('order_ABC', 'pay_1', buildOrder),
      ).rejects.toBeInstanceOf(PaymentIntentMissingError);
    });

    it('throws PaymentIntentRejectedError for a failed intent', async () => {
      mockIntentDoc({ status: 'failed' });
      const { txGet } = makeClaimTx({
        intentData: { ...INTENT, status: 'failed' },
      });
      mockRunTransaction.mockImplementation(
        async (fn: (tx: MockClaimTx) => Promise<unknown>) => {
          return fn({ get: txGet, set: jest.fn(), update: jest.fn() });
        },
      );

      await expect(
        claimPaymentIntentAndCreateOrder('order_ABC', 'pay_1', buildOrder),
      ).rejects.toBeInstanceOf(PaymentIntentRejectedError);
    });

    it('throws PaymentIntentFulfilledError when the intent claims fulfilled but its order doc is gone', async () => {
      mockIntentDoc({ status: 'fulfilled', orderDocId: 'gone' });
      const { txGet } = makeClaimTx({
        intentData: { ...INTENT, status: 'fulfilled', orderDocId: 'gone' },
        orderExists: false,
      });
      mockRunTransaction.mockImplementation(
        async (fn: (tx: MockClaimTx) => Promise<unknown>) => {
          return fn({ get: txGet, set: jest.fn(), update: jest.fn() });
        },
      );

      await expect(
        claimPaymentIntentAndCreateOrder('order_ABC', 'pay_1', buildOrder),
      ).rejects.toBeInstanceOf(PaymentIntentFulfilledError);
    });
  });
});
