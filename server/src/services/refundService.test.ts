import {
  claimOrderRefundAttempt,
  findOrderByOrderId,
  listProcessedRefundsMissingBankReference,
  listOrdersAwaitingRefund,
  markOrderRefundBankReferenceNumber,
  markOrderRefundFailed,
  markOrderRefundProcessed,
  markOrderRefundSkipped,
} from '../models/orderModel';
import { getRazorpayKeyId, getRefundRetryMaxAttempts } from '../config/env';
import { logger } from '../utils/logger';

jest.mock('../models/orderModel', () => ({
  claimOrderRefundAttempt: jest.fn(),
  findOrderByOrderId: jest.fn(),
  listProcessedRefundsMissingBankReference: jest.fn(),
  listOrdersAwaitingRefund: jest.fn(),
  markOrderRefundBankReferenceNumber: jest.fn(),
  markOrderRefundFailed: jest.fn(),
  markOrderRefundProcessed: jest.fn(),
  markOrderRefundSkipped: jest.fn(),
}));

jest.mock('../config/env', () => ({
  getRazorpayKeyId: jest.fn(() => 'rzp_test_key'),
  getRazorpayKeySecret: jest.fn(() => 'rzp_test_secret'),
  getRefundRetryMaxAttempts: jest.fn(() => 12),
}));

jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import {
  createRazorpayRefund,
  fetchRefundBankReferenceNumber,
  findExistingRazorpayRefund,
  lookupPaymentCaptureState,
  requestRefundForOrder,
  retryPendingRefunds,
} from './refundService';

import type { OrderDocument } from '../types/order';

const mockClaim = jest.mocked(claimOrderRefundAttempt);
const mockFind = jest.mocked(findOrderByOrderId);
const mockListAwaiting = jest.mocked(listOrdersAwaitingRefund);
const mockListMissingReferences = jest.mocked(
  listProcessedRefundsMissingBankReference,
);
const mockMarkBankReference = jest.mocked(markOrderRefundBankReferenceNumber);
const mockProcessed = jest.mocked(markOrderRefundProcessed);
const mockFailed = jest.mocked(markOrderRefundFailed);
const mockSkipped = jest.mocked(markOrderRefundSkipped);
const mockMaxAttempts = jest.mocked(getRefundRetryMaxAttempts);
const mockErrorLog = jest.mocked(logger.error);

const ORDER: OrderDocument = {
  orderId: 'ORD-1234',
  uid: 'user-1',
  status: 'Cancelled',
  createdAt: '2026-09-29T10:00:00.000Z',
  items: [],
  amountPaise: 25000,
  currency: 'INR',
  razorpayPaymentId: 'pay_123',
  refundStatus: 'pending',
  refundAmountPaise: 25000,
  refundAttempts: 0,
};

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Response;
}

/**
 * Routes fetch by URL shape so tests do not depend on the exact call order of
 * the capture lookup, the refunds list, and the refund creation.
 */
function routeRazorpay(routes: {
  payment?: () => Response | Promise<Response>;
  refunds?: () => Response | Promise<Response>;
  create?: (url: string, callIndex: number) => Response | Promise<Response>;
}): jest.SpyInstance {
  let createCalls = 0;
  return jest.spyOn(global, 'fetch').mockImplementation((input) => {
    const url = String(input);
    if (url.endsWith('/refund')) {
      const index = createCalls;
      createCalls += 1;
      return Promise.resolve(
        routes.create
          ? routes.create(url, index)
          : jsonResponse({}, false, 500),
      );
    }
    if (url.endsWith('/refunds')) {
      return Promise.resolve(
        routes.refunds ? routes.refunds() : jsonResponse({ items: [] }),
      );
    }
    return Promise.resolve(
      routes.payment ? routes.payment() : jsonResponse({ status: 'captured' }),
    );
  });
}

describe('refundService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMaxAttempts.mockReturnValue(12);
    mockClaim.mockResolvedValue('claimed');
    mockListMissingReferences.mockResolvedValue([]);
  });

  describe('createRazorpayRefund', () => {
    it('issues a full refund and returns the refund id', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(jsonResponse({ id: 'rfnd_1', status: 'processed' }));

      await expect(createRazorpayRefund('pay_123', 25000)).resolves.toEqual({
        kind: 'processed',
        refundId: 'rfnd_1',
      });

      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe('https://api.razorpay.com/v1/payments/pay_123/refund');
      expect((init as RequestInit).method).toBe('POST');
      expect(JSON.parse(String((init as RequestInit).body))).toStrictEqual({
        amount: 25000,
        currency: 'INR',
        speed: 'normal',
      });
      expect((init as RequestInit).headers).toMatchObject({
        Authorization: `Basic ${Buffer.from('rzp_test_key:rzp_test_secret').toString('base64')}`,
      });
    });

    it('returns the provider bank reference when Razorpay supplies it', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(
        jsonResponse({
          id: 'rfnd_rrn',
          status: 'processed',
          acquirer_data: { rrn: 'UTR408712345678' },
        }),
      );

      await expect(
        createRazorpayRefund('pay_123', 25000),
      ).resolves.toMatchObject({
        kind: 'processed',
        refundBankReferenceNumber: 'UTR408712345678',
      });
    });

    it.each([undefined, null])(
      'omits a missing/null bank reference (%s)',
      async (rrn) => {
        jest.spyOn(global, 'fetch').mockResolvedValue(
          jsonResponse({
            id: 'rfnd_no_rrn',
            status: 'processed',
            acquirer_data: { rrn },
          }),
        );

        await expect(createRazorpayRefund('pay_123', 25000)).resolves.toEqual({
          kind: 'processed',
          refundId: 'rfnd_no_rrn',
        });
      },
    );

    it('treats a pending provider status as processed', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(jsonResponse({ id: 'rfnd_2', status: 'pending' }));

      await expect(createRazorpayRefund('pay_123', 25000)).resolves.toEqual({
        kind: 'processed',
        refundId: 'rfnd_2',
        refundBankReferenceNumber: undefined,
        refundStatus: 'pending',
      });
    });

    it('reports a provider HTTP error as failed without throwing', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(jsonResponse({}, false, 500));

      await expect(createRazorpayRefund('pay_123', 25000)).resolves.toEqual({
        kind: 'failed',
        reason: 'Razorpay refund HTTP 500',
      });
    });

    it('reports an unexpected provider status as failed', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(jsonResponse({ id: 'rfnd_3', status: 'failed' }));

      const result = await createRazorpayRefund('pay_123', 25000);

      expect(result.kind).toBe('failed');
    });

    it('reports an unreachable provider as failed without throwing', async () => {
      jest.spyOn(global, 'fetch').mockRejectedValue(new Error('network down'));

      await expect(createRazorpayRefund('pay_123', 25000)).resolves.toEqual({
        kind: 'failed',
        reason: 'Razorpay refund request was unreachable',
      });
    });

    it('reports a missing credential as failed', async () => {
      mockMaxAttempts.mockReturnValue(12);
      jest.mocked(getRazorpayKeyId).mockImplementation(() => {
        throw new Error('missing');
      });
      const fetchMock = jest.spyOn(global, 'fetch');

      await expect(createRazorpayRefund('pay_123', 25000)).resolves.toEqual({
        kind: 'failed',
        reason: 'Razorpay credentials are not configured',
      });
      expect(fetchMock).not.toHaveBeenCalled();

      jest.mocked(getRazorpayKeyId).mockReturnValue('rzp_test_key');
    });
  });

  describe('fetchRefundBankReferenceNumber', () => {
    it('fetches the provider refund and returns its RRN', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(
          jsonResponse({ acquirer_data: { rrn: 'UTR408712345678' } }),
        );

      await expect(fetchRefundBankReferenceNumber('rfnd_123')).resolves.toBe(
        'UTR408712345678',
      );
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.razorpay.com/v1/refunds/rfnd_123',
        expect.objectContaining({ headers: expect.any(Object) }),
      );
    });
  });

  describe('findExistingRazorpayRefund', () => {
    it('prefers a processed refund over a pending one', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(
        jsonResponse({
          items: [
            { id: 'rfnd_pending', status: 'pending' },
            { id: 'rfnd_done', status: 'processed' },
          ],
        }),
      );

      await expect(findExistingRazorpayRefund('pay_123')).resolves.toEqual({
        kind: 'found',
        refundId: 'rfnd_done',
        refundStatus: 'processed',
      });
    });

    it('falls back to a pending refund when nothing is processed', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(
          jsonResponse({ items: [{ id: 'rfnd_p', status: 'pending' }] }),
        );

      await expect(findExistingRazorpayRefund('pay_123')).resolves.toEqual({
        kind: 'found',
        refundId: 'rfnd_p',
        refundStatus: 'pending',
      });
    });

    it('reports none when the payment has no refunds', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(jsonResponse({ items: [] }));

      await expect(findExistingRazorpayRefund('pay_123')).resolves.toEqual({
        kind: 'none',
      });
    });

    it('reports unknown, not none, when the provider list errors', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(jsonResponse({}, false, 500));

      await expect(findExistingRazorpayRefund('pay_123')).resolves.toEqual({
        kind: 'unknown',
        reason: 'Razorpay refunds list HTTP 500',
      });
    });

    it('reports unknown when the provider list is unreachable', async () => {
      jest.spyOn(global, 'fetch').mockRejectedValue(new Error('network down'));

      await expect(findExistingRazorpayRefund('pay_123')).resolves.toEqual({
        kind: 'unknown',
        reason: 'Razorpay refunds list was unreachable',
      });
    });
  });

  describe('lookupPaymentCaptureState', () => {
    it('reports a captured payment', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(jsonResponse({ status: 'captured' }));

      await expect(lookupPaymentCaptureState('pay_123')).resolves.toEqual({
        kind: 'captured',
      });
    });

    it.each(['authorized', 'created', 'attempted'])(
      'reports an %s payment as uncaptured',
      async (status) => {
        jest.spyOn(global, 'fetch').mockResolvedValue(jsonResponse({ status }));

        await expect(lookupPaymentCaptureState('pay_123')).resolves.toEqual({
          kind: 'uncaptured',
        });
      },
    );

    it('reports unknown when the payment fetch errors', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(jsonResponse({}, false, 404));

      await expect(lookupPaymentCaptureState('pay_123')).resolves.toEqual({
        kind: 'unknown',
        reason: 'Razorpay payment fetch HTTP 404',
      });
    });

    it('reports unknown when the payment fetch is unreachable', async () => {
      jest.spyOn(global, 'fetch').mockRejectedValue(new Error('network down'));

      await expect(lookupPaymentCaptureState('pay_123')).resolves.toEqual({
        kind: 'unknown',
        reason: 'Razorpay payment fetch was unreachable',
      });
    });
  });

  describe('requestRefundForOrder', () => {
    it('refunds the full order amount and records it as processed', async () => {
      mockFind.mockResolvedValue({ id: 'doc-1', data: ORDER });
      const fetchMock = routeRazorpay({
        refunds: () => jsonResponse({ items: [] }),
        create: () => jsonResponse({ id: 'rfnd_1', status: 'processed' }),
      });

      await expect(requestRefundForOrder('ORD-1234')).resolves.toEqual({
        kind: 'processed',
        refundId: 'rfnd_1',
      });

      const createCall = fetchMock.mock.calls.find(([url]) =>
        String(url).endsWith('/refund'),
      );
      expect(JSON.parse(String(createCall![1]!.body))).toStrictEqual({
        amount: 25000,
        currency: 'INR',
        speed: 'normal',
      });
      expect(mockProcessed).toHaveBeenCalledWith('ORD-1234', 'rfnd_1');
    });

    it('skips an authorized-but-uncaptured payment without retrying it', async () => {
      mockFind.mockResolvedValue({ id: 'doc-1', data: ORDER });
      const fetchMock = routeRazorpay({
        payment: () => jsonResponse({ status: 'authorized' }),
      });

      await expect(requestRefundForOrder('ORD-1234')).resolves.toEqual({
        kind: 'skipped',
        reason: 'Payment was authorized but never captured',
      });
      expect(mockSkipped).toHaveBeenCalledWith('ORD-1234');
      expect(
        fetchMock.mock.calls.some(([url]) => String(url).endsWith('/refund')),
      ).toBe(false);
    });

    it('skips an order that carries no Razorpay payment', async () => {
      mockFind.mockResolvedValue({
        id: 'doc-1',
        data: { ...ORDER, razorpayPaymentId: undefined },
      });

      await expect(requestRefundForOrder('ORD-1234')).resolves.toEqual({
        kind: 'skipped',
        reason: 'Order carries no Razorpay payment to refund',
      });
      expect(mockSkipped).toHaveBeenCalledWith('ORD-1234');
      expect(mockClaim).not.toHaveBeenCalled();
    });

    it('skips an order with no refundable amount', async () => {
      mockFind.mockResolvedValue({
        id: 'doc-1',
        data: { ...ORDER, refundAmountPaise: 0 },
      });

      const result = await requestRefundForOrder('ORD-1234');

      expect(result.kind).toBe('skipped');
      expect(mockSkipped).toHaveBeenCalledWith('ORD-1234');
    });

    it('skips an order that is not cancelled', async () => {
      mockFind.mockResolvedValue({
        id: 'doc-1',
        data: { ...ORDER, status: 'Confirmed' },
      });

      await expect(requestRefundForOrder('ORD-1234')).resolves.toEqual({
        kind: 'skipped',
        reason: 'Order is not cancelled',
      });
    });

    it('adopts an existing Razorpay refund instead of creating a second one', async () => {
      mockFind.mockResolvedValue({ id: 'doc-1', data: ORDER });
      const fetchMock = routeRazorpay({
        refunds: () =>
          jsonResponse({
            items: [{ id: 'rfnd_existing', status: 'processed' }],
          }),
      });

      await expect(requestRefundForOrder('ORD-1234')).resolves.toEqual({
        kind: 'processed',
        refundId: 'rfnd_existing',
      });

      expect(
        fetchMock.mock.calls.some(([url]) => String(url).endsWith('/refund')),
      ).toBe(false);
      expect(mockProcessed).toHaveBeenCalledWith('ORD-1234', 'rfnd_existing');
    });

    it('does not create a second refund when the provider list is unreachable', async () => {
      mockFind.mockResolvedValue({ id: 'doc-1', data: ORDER });
      const fetchMock = routeRazorpay({
        refunds: () => {
          throw new Error('network down');
        },
      });

      await expect(requestRefundForOrder('ORD-1234')).resolves.toEqual({
        kind: 'failed',
        reason: 'Razorpay refunds list was unreachable',
      });

      expect(
        fetchMock.mock.calls.some(([url]) => String(url).endsWith('/refund')),
      ).toBe(false);
      expect(mockProcessed).not.toHaveBeenCalled();
      expect(mockFailed).toHaveBeenCalledWith(
        'ORD-1234',
        'Razorpay refunds list was unreachable',
      );
    });

    it('records a failure so the refund is retried later', async () => {
      mockFind.mockResolvedValue({ id: 'doc-1', data: ORDER });
      routeRazorpay({
        refunds: () => jsonResponse({ items: [] }),
        create: () => jsonResponse({}, false, 502),
      });

      await expect(requestRefundForOrder('ORD-1234')).resolves.toEqual({
        kind: 'failed',
        reason: 'Razorpay refund HTTP 502',
      });
      expect(mockFailed).toHaveBeenCalledWith(
        'ORD-1234',
        'Razorpay refund HTTP 502',
      );
    });

    it('does nothing when the order has already been refunded', async () => {
      mockFind.mockResolvedValue({
        id: 'doc-1',
        data: { ...ORDER, refundStatus: 'processed', refundId: 'rfnd_1' },
      });

      await expect(requestRefundForOrder('ORD-1234')).resolves.toEqual({
        kind: 'processed',
        refundId: 'rfnd_1',
      });
      expect(mockClaim).not.toHaveBeenCalled();
    });

    it('does nothing when the order no longer exists', async () => {
      mockFind.mockResolvedValue(null);

      await expect(requestRefundForOrder('ORD-1234')).resolves.toEqual({
        kind: 'skipped',
        reason: 'Order no longer exists',
      });
    });

    it('makes no provider call when the retry budget is exhausted', async () => {
      mockFind.mockResolvedValue({ id: 'doc-1', data: ORDER });
      mockClaim.mockResolvedValue('exhausted');
      const fetchMock = jest.spyOn(global, 'fetch');

      await requestRefundForOrder('ORD-1234');

      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockErrorLog).toHaveBeenCalledWith(
        expect.stringContaining('exhausted its refund retry budget'),
      );
    });
  });

  describe('retryPendingRefunds', () => {
    it('retries missing bank references for already processed refunds', async () => {
      mockListAwaiting.mockResolvedValue([]);
      mockListMissingReferences.mockResolvedValue([
        { ...ORDER, refundStatus: 'processed', refundId: 'rfnd_123' },
      ]);
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(
          jsonResponse({ acquirer_data: { rrn: 'UTR408712345678' } }),
        );

      await retryPendingRefunds();

      expect(mockMarkBankReference).toHaveBeenCalledWith(
        ORDER.orderId,
        'UTR408712345678',
      );
    });

    it('refunds every order still awaiting one', async () => {
      mockListAwaiting.mockResolvedValue([
        { ...ORDER, orderId: 'ORD-1' },
        { ...ORDER, orderId: 'ORD-2' },
      ]);
      let created = 0;
      routeRazorpay({
        refunds: () => jsonResponse({ items: [] }),
        create: () => {
          created += 1;
          return jsonResponse({
            id: `rfnd_${created}`,
            status: 'processed',
          });
        },
      });

      await retryPendingRefunds();

      expect(mockListAwaiting).toHaveBeenCalledWith(12);
      expect(mockProcessed).toHaveBeenCalledWith('ORD-1', 'rfnd_1');
      expect(mockProcessed).toHaveBeenCalledWith('ORD-2', 'rfnd_2');
    });

    it('adopts an existing refund on a retry rather than creating a duplicate', async () => {
      mockListAwaiting.mockResolvedValue([{ ...ORDER, orderId: 'ORD-1' }]);
      const fetchMock = routeRazorpay({
        refunds: () =>
          jsonResponse({ items: [{ id: 'rfnd_first', status: 'processed' }] }),
      });

      await retryPendingRefunds();

      expect(
        fetchMock.mock.calls.some(([url]) => String(url).endsWith('/refund')),
      ).toBe(false);
      expect(mockProcessed).toHaveBeenCalledWith('ORD-1', 'rfnd_first');
    });

    it('keeps processing the batch when one order fails', async () => {
      mockListAwaiting.mockResolvedValue([
        { ...ORDER, orderId: 'ORD-1', razorpayPaymentId: 'pay_boom' },
        { ...ORDER, orderId: 'ORD-2', razorpayPaymentId: 'pay_ok' },
      ]);
      routeRazorpay({
        refunds: () => jsonResponse({ items: [] }),
        create: (_url, index) =>
          index === 0
            ? jsonResponse({}, false, 500)
            : jsonResponse({ id: 'rfnd_2', status: 'processed' }),
      });

      await retryPendingRefunds();

      expect(mockFailed).toHaveBeenCalledWith('ORD-1', expect.any(String));
      expect(mockProcessed).toHaveBeenCalledWith('ORD-2', 'rfnd_2');
    });

    it('logs an exhausted order and moves on', async () => {
      mockListAwaiting.mockResolvedValue([
        { ...ORDER, orderId: 'ORD-1' },
        { ...ORDER, orderId: 'ORD-2' },
      ]);
      mockClaim
        .mockResolvedValueOnce('exhausted')
        .mockResolvedValueOnce('claimed');
      routeRazorpay({
        refunds: () => jsonResponse({ items: [] }),
        create: () => jsonResponse({ id: 'rfnd_2', status: 'processed' }),
      });

      await retryPendingRefunds();

      expect(mockErrorLog).toHaveBeenCalledWith(
        expect.stringContaining('ORD-1'),
      );
      expect(mockProcessed).toHaveBeenCalledWith('ORD-2', 'rfnd_2');
    });

    it('does nothing when no refund is outstanding', async () => {
      mockListAwaiting.mockResolvedValue([]);
      const fetchMock = jest.spyOn(global, 'fetch');

      await retryPendingRefunds();

      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockClaim).not.toHaveBeenCalled();
    });
  });
});
