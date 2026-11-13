import { createHmac } from 'node:crypto';

import { WebhookSignatureError, handleRazorpayWebhook } from './webhookService';
import { getRazorpayWebhookSecret } from '../config/env';
import {
  getPaymentIntent,
  markPaymentIntentFailed,
} from '../models/paymentIntentModel';
import { createOrderForPaidIntent } from './orderService';
import { verifyCapturedPayment } from './razorpayPayments';
import { markOrderRefundByPaymentId } from '../models/orderModel';
import {
  fetchPaymentBankReferenceNumber,
  fetchRefundBankReferenceNumber,
} from './refundService';

jest.mock('../config/env', () => ({
  getRazorpayWebhookSecret: jest.fn(),
}));
jest.mock('../models/paymentIntentModel', () => ({
  getPaymentIntent: jest.fn(),
  markPaymentIntentFailed: jest.fn(),
}));
jest.mock('../models/orderModel', () => ({
  markOrderRefundByPaymentId: jest.fn(),
}));
jest.mock('./orderService', () => ({
  createOrderForPaidIntent: jest.fn(),
}));
jest.mock('./razorpayPayments', () => ({
  verifyCapturedPayment: jest.fn(),
}));
jest.mock('./refundService', () => ({
  fetchPaymentBankReferenceNumber: jest.fn(),
  fetchRefundBankReferenceNumber: jest.fn(),
}));

const mockGetSecret = jest.mocked(getRazorpayWebhookSecret);
const mockGetPaymentIntent = jest.mocked(getPaymentIntent);
const mockMarkFailed = jest.mocked(markPaymentIntentFailed);
const mockCreateOrderForPaidIntent = jest.mocked(createOrderForPaidIntent);
const mockVerifyCapturedPayment = jest.mocked(verifyCapturedPayment);
const mockMarkRefundByPaymentId = jest.mocked(markOrderRefundByPaymentId);
const mockFetchRefundBankReferenceNumber = jest.mocked(
  fetchRefundBankReferenceNumber,
);
const mockFetchPaymentBankReferenceNumber = jest.mocked(
  fetchPaymentBankReferenceNumber,
);

const SECRET = 'rzp_webhook_secret_test';

const CREATED_ORDER = {
  orderId: 'ORD-1234',
  uid: 'user-1',
  status: 'Confirmed' as const,
  createdAt: '2026-08-24T03:00:00.000Z',
  items: [],
  amountPaise: 4000,
  currency: 'INR' as const,
};

function sign(body: string): string {
  return createHmac('sha256', SECRET).update(body).digest('hex');
}

function capturedBody(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_29QQoUBi66xm2f',
          order_id: 'order_RB58MiP5SPFYyM',
          amount: 4000,
          status: 'captured',
          ...overrides,
        },
      },
    },
  });
}

function authorizedBody(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    event: 'payment.authorized',
    payload: {
      payment: {
        entity: {
          id: 'pay_29QQoUBi66xm2f',
          order_id: 'order_RB58MiP5SPFYyM',
          amount: 4000,
          status: 'authorized',
          ...overrides,
        },
      },
    },
  });
}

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
  ],
  amountPaise: 4000,
  currency: 'INR' as const,
  status: 'pending' as const,
  createdAt: '2026-08-24T03:00:00.000Z',
};

beforeEach(() => {
  jest.resetAllMocks();
  mockGetSecret.mockReturnValue(SECRET);
  mockFetchRefundBankReferenceNumber.mockResolvedValue(undefined);
  mockFetchPaymentBankReferenceNumber.mockResolvedValue(undefined);
});

describe('webhookService.handleRazorpayWebhook', () => {
  it('rejects a tampered signature with WebhookSignatureError', async () => {
    const body = capturedBody();

    await expect(
      handleRazorpayWebhook(
        body,
        `sha256=${createHmac('sha256', 'wrong').update(body).digest('hex')}`,
      ),
    ).rejects.toBeInstanceOf(WebhookSignatureError);

    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
  });

  it('rejects a missing signature header', async () => {
    await expect(
      handleRazorpayWebhook(capturedBody(), ''),
    ).rejects.toBeInstanceOf(WebhookSignatureError);
  });

  it('accepts the sha256= header form', async () => {
    mockGetPaymentIntent.mockResolvedValue(INTENT);
    mockCreateOrderForPaidIntent.mockResolvedValue({
      order: CREATED_ORDER,
      created: true,
    });

    await expect(
      handleRazorpayWebhook(capturedBody(), `sha256=${sign(capturedBody())}`),
    ).resolves.toBeUndefined();
  });

  it('accepts Razorpay comma-separated multi-signature headers', async () => {
    const body = capturedBody();
    mockGetPaymentIntent.mockResolvedValue(INTENT);
    mockCreateOrderForPaidIntent.mockResolvedValue({
      order: CREATED_ORDER,
      created: true,
    });

    await expect(
      handleRazorpayWebhook(
        body,
        `sha256=stale_signature_ignored,sha256=${sign(body)}`,
      ),
    ).resolves.toBeUndefined();
  });

  it('accepts a bare-hex signature (no sha256= prefix)', async () => {
    const body = capturedBody();
    mockGetPaymentIntent.mockResolvedValue(INTENT);
    mockCreateOrderForPaidIntent.mockResolvedValue({
      order: CREATED_ORDER,
      created: true,
    });

    await expect(
      handleRazorpayWebhook(body, sign(body)),
    ).resolves.toBeUndefined();
  });

  it('builds the order on payment.captured', async () => {
    const body = capturedBody();
    mockGetPaymentIntent.mockResolvedValue(INTENT);
    mockCreateOrderForPaidIntent.mockResolvedValue({
      order: CREATED_ORDER,
      created: true,
    });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockGetPaymentIntent).toHaveBeenCalledWith('order_RB58MiP5SPFYyM');
    expect(mockCreateOrderForPaidIntent).toHaveBeenCalledWith({
      intent: INTENT,
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
    });
  });

  it('ignores payment.captured without an order id', async () => {
    const body = capturedBody({ order_id: '' });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
  });

  it('ignores payment.captured for an unknown razorpay order', async () => {
    const body = capturedBody();
    mockGetPaymentIntent.mockResolvedValue(null);

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
  });

  it('ignores duplicate payment.captured deliveries once the intent is fulfilled', async () => {
    const body = capturedBody();
    mockGetPaymentIntent.mockResolvedValue({ ...INTENT, status: 'fulfilled' });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
  });

  it('refuses to create an order when the captured amount mismatches the intent and marks the intent failed', async () => {
    const body = capturedBody({ amount: 9999 });
    mockGetPaymentIntent.mockResolvedValue(INTENT);

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
    expect(mockMarkFailed).toHaveBeenCalledWith(
      'order_RB58MiP5SPFYyM',
      'pay_29QQoUBi66xm2f',
      'webhook amount mismatch',
    );
  });

  it('swallows a failure to mark an amount-mismatched intent itself', async () => {
    const body = capturedBody({ amount: 9999 });
    mockGetPaymentIntent.mockResolvedValue(INTENT);
    mockMarkFailed.mockRejectedValue(new Error('firestore down'));
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    await expect(
      handleRazorpayWebhook(body, `sha256=${sign(body)}`),
    ).resolves.toBeUndefined();

    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining('Failed to mark mismatched intent failed:'),
      expect.any(Error),
    );
    consoleError.mockRestore();
  });

  it('ignores payment.failed for an unknown razorpay order', async () => {
    const body = JSON.stringify({
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: 'pay_29QQoUBi66xm2f',
            order_id: 'order_RB58MiP5SPFYyM',
          },
        },
      },
    });
    mockGetPaymentIntent.mockResolvedValue(null);

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockMarkFailed).not.toHaveBeenCalled();
  });

  it('ignores payment.failed once the intent is no longer pending', async () => {
    const body = JSON.stringify({
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: 'pay_29QQoUBi66xm2f',
            order_id: 'order_RB58MiP5SPFYyM',
          },
        },
      },
    });
    mockGetPaymentIntent.mockResolvedValue({ ...INTENT, status: 'fulfilled' });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockMarkFailed).not.toHaveBeenCalled();
  });

  it('marks the intent failed on payment.failed', async () => {
    const body = JSON.stringify({
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: 'pay_29QQoUBi66xm2f',
            order_id: 'order_RB58MiP5SPFYyM',
          },
        },
      },
    });
    mockGetPaymentIntent.mockResolvedValue(INTENT);

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockMarkFailed).toHaveBeenCalledWith(
      'order_RB58MiP5SPFYyM',
      'pay_29QQoUBi66xm2f',
      'webhook payment.failed',
    );
    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
  });

  describe('016 refund events', () => {
    function refundBody(event: string, refund: Record<string, unknown>) {
      return JSON.stringify({
        event,
        payload: { refund: { entity: refund } },
      });
    }

    it('reconciles refund.processed against the payment id', async () => {
      const body = refundBody('refund.processed', {
        id: 'rfnd_123',
        payment_id: 'pay_29QQoUBi66xm2f',
        status: 'processed',
        acquirer_data: { rrn: 'UTR408712345678' },
      });

      await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

      expect(mockMarkRefundByPaymentId).toHaveBeenCalledWith(
        'pay_29QQoUBi66xm2f',
        'processed',
        'rfnd_123',
        'UTR408712345678',
      );
      expect(mockGetPaymentIntent).not.toHaveBeenCalled();
    });

    it('looks up the bank reference when a processed webhook omits it', async () => {
      mockFetchRefundBankReferenceNumber.mockResolvedValue('UTR408712345678');
      const body = refundBody('refund.processed', {
        id: 'rfnd_123',
        payment_id: 'pay_29QQoUBi66xm2f',
        status: 'processed',
      });

      await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

      expect(mockFetchRefundBankReferenceNumber).toHaveBeenCalledWith(
        'rfnd_123',
      );
      expect(mockMarkRefundByPaymentId).toHaveBeenCalledWith(
        'pay_29QQoUBi66xm2f',
        'processed',
        'rfnd_123',
        'UTR408712345678',
      );
    });

    it('reconciles refund.failed against the payment id', async () => {
      const body = refundBody('refund.failed', {
        id: 'rfnd_123',
        payment_id: 'pay_29QQoUBi66xm2f',
        status: 'failed',
      });

      await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

      expect(mockMarkRefundByPaymentId).toHaveBeenCalledWith(
        'pay_29QQoUBi66xm2f',
        'failed',
        'rfnd_123',
      );
    });

    it('still reconciles when the refund entity carries no id', async () => {
      const body = refundBody('refund.processed', {
        payment_id: 'pay_29QQoUBi66xm2f',
      });

      await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

      expect(mockMarkRefundByPaymentId).toHaveBeenCalledWith(
        'pay_29QQoUBi66xm2f',
        'processed',
        undefined,
      );
    });

    it('ignores a refund event with no resolvable payment id', async () => {
      const body = refundBody('refund.processed', { id: 'rfnd_123' });

      await expect(
        handleRazorpayWebhook(body, `sha256=${sign(body)}`),
      ).resolves.toBeUndefined();
      expect(mockMarkRefundByPaymentId).not.toHaveBeenCalled();
    });
  });

  it('captures an authorized UPI payment before creating the order', async () => {
    const body = authorizedBody({ method: 'upi' });
    mockGetPaymentIntent.mockResolvedValue(INTENT);
    mockVerifyCapturedPayment.mockResolvedValue({ kind: 'paid' });
    mockCreateOrderForPaidIntent.mockResolvedValue({
      order: CREATED_ORDER,
      created: true,
    });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockGetPaymentIntent).toHaveBeenCalledWith('order_RB58MiP5SPFYyM');
    expect(mockVerifyCapturedPayment).toHaveBeenCalledWith({
      razorpayOrderId: 'order_RB58MiP5SPFYyM',
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
      expectedAmountPaise: 4000,
    });
    expect(mockCreateOrderForPaidIntent).toHaveBeenCalledWith({
      intent: INTENT,
      razorpayPaymentId: 'pay_29QQoUBi66xm2f',
    });
  });

  it('does not create an order when an authorized UPI payment cannot be captured', async () => {
    const body = authorizedBody({ method: 'upi' });
    mockGetPaymentIntent.mockResolvedValue(INTENT);
    mockVerifyCapturedPayment.mockResolvedValue({
      kind: 'not-paid',
      reason: 'payment is authorized but could not be captured',
    });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
    expect(mockMarkFailed).not.toHaveBeenCalled();
  });

  it('does not create an order for a non-UPI payment.authorized (still awaiting capture)', async () => {
    const body = authorizedBody({ method: 'card' });
    mockGetPaymentIntent.mockResolvedValue(INTENT);

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
    expect(mockMarkFailed).not.toHaveBeenCalled();
  });

  it('refuses an authorized UPI payment whose amount mismatches the intent', async () => {
    const body = authorizedBody({ method: 'upi', amount: 9999 });
    mockGetPaymentIntent.mockResolvedValue(INTENT);

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
    expect(mockVerifyCapturedPayment).not.toHaveBeenCalled();
    expect(mockMarkFailed).toHaveBeenCalledWith(
      'order_RB58MiP5SPFYyM',
      'pay_29QQoUBi66xm2f',
      'webhook amount mismatch',
    );
  });

  it('ignores payment.authorized without an order id', async () => {
    const body = authorizedBody({ method: 'upi', order_id: '' });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
  });

  it('tolerates a small authorized-amount delta and still creates the order', async () => {
    const body = authorizedBody({ method: 'upi', amount: 4099 });
    mockGetPaymentIntent.mockResolvedValue(INTENT);
    mockVerifyCapturedPayment.mockResolvedValue({ kind: 'paid' });
    mockCreateOrderForPaidIntent.mockResolvedValue({
      order: CREATED_ORDER,
      created: true,
    });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockCreateOrderForPaidIntent).toHaveBeenCalled();
    expect(mockMarkFailed).not.toHaveBeenCalled();
  });

  it('tolerates a small captured-amount delta and still creates the order', async () => {
    const body = capturedBody({ amount: 4099 });
    mockGetPaymentIntent.mockResolvedValue(INTENT);
    mockCreateOrderForPaidIntent.mockResolvedValue({
      order: CREATED_ORDER,
      created: true,
    });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockCreateOrderForPaidIntent).toHaveBeenCalled();
    expect(mockMarkFailed).not.toHaveBeenCalled();
  });

  it('ignores unsupported events without touching models', async () => {
    const body = JSON.stringify({ event: 'subscription.activated' });

    await handleRazorpayWebhook(body, `sha256=${sign(body)}`);

    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
    expect(mockMarkFailed).not.toHaveBeenCalled();
    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
  });

  it('ignores unparseable payload bodies after a valid signature', async () => {
    await handleRazorpayWebhook('not-json', `sha256=${sign('not-json')}`);

    expect(mockGetPaymentIntent).not.toHaveBeenCalled();
    expect(mockCreateOrderForPaidIntent).not.toHaveBeenCalled();
  });
});
