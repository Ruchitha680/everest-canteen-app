import { getRefundRetryMaxAttempts } from '../config/env';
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
import type { RefundClaimOutcome } from '../models/orderModel';
import { asNonEmptyLowercaseString, asNonEmptyString } from '../utils/coercion';
import { logger } from '../utils/logger';
import { RAZORPAY_PAYMENTS_URL, razorpayAuthHeader } from './razorpayClient';
import type { OrderDocument } from '../types/order';

export type RefundAttemptResult =
  | {
      kind: 'processed';
      refundId?: string;
      refundBankReferenceNumber?: string;
      refundStatus?: 'pending' | 'processed';
    }
  | { kind: 'failed'; reason: string }
  | { kind: 'skipped'; reason: string };

interface RazorpayRefundRecord {
  id?: unknown;
  status?: unknown;
  acquirer_data?: { rrn?: unknown; arn?: unknown; utr?: unknown } | null;
}

const RAZORPAY_REFUNDS_URL = 'https://api.razorpay.com/v1/refunds';

function bankReferenceFromRefund(
  refund: RazorpayRefundRecord | undefined,
): string | undefined {
  return (
    asNonEmptyString(refund?.acquirer_data?.rrn) ??
    asNonEmptyString(refund?.acquirer_data?.arn) ??
    asNonEmptyString(refund?.acquirer_data?.utr)
  );
}

export async function fetchRefundBankReferenceNumber(
  refundId: string,
): Promise<string | undefined> {
  const auth = await razorpayAuthHeader();
  if (!auth) {
    return undefined;
  }

  try {
    const response = await fetch(
      `${RAZORPAY_REFUNDS_URL}/${encodeURIComponent(refundId)}`,
      { headers: { Authorization: auth } },
    );
    if (!response.ok) {
      logger.warn(
        `[refundService] refund details HTTP ${response.status} for ${refundId}`,
      );
      return undefined;
    }

    return bankReferenceFromRefund(
      (await response.json()) as RazorpayRefundRecord,
    );
  } catch (err) {
    logger.warn(
      `[refundService] refund details unreachable for ${refundId}:`,
      err,
    );
    return undefined;
  }
}

export async function fetchPaymentBankReferenceNumber(
  paymentId: string,
): Promise<string | undefined> {
  const auth = await razorpayAuthHeader();
  if (!auth) {
    return undefined;
  }

  try {
    const response = await fetch(
      `${RAZORPAY_PAYMENTS_URL}/${encodeURIComponent(paymentId)}`,
      { headers: { Authorization: auth } },
    );
    if (!response.ok) {
      logger.warn(
        `[refundService] payment details HTTP ${response.status} for ${paymentId}`,
      );
      return undefined;
    }
    return bankReferenceFromRefund(
      (await response.json()) as RazorpayRefundRecord,
    );
  } catch (err) {
    logger.warn(
      `[refundService] payment details unreachable for ${paymentId}:`,
      err,
    );
    return undefined;
  }
}

export async function createRazorpayRefund(
  razorpayPaymentId: string,
  amountPaise: number,
): Promise<RefundAttemptResult> {
  const auth = await razorpayAuthHeader();
  if (!auth) {
    return {
      kind: 'failed',
      reason: 'Razorpay credentials are not configured',
    };
  }

  try {
    const response = await fetch(
      `${RAZORPAY_PAYMENTS_URL}/${encodeURIComponent(razorpayPaymentId)}/refund`,
      {
        method: 'POST',
        headers: {
          Authorization: auth,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          speed: 'normal',
        }),
      },
    );

    if (!response.ok) {
      const reason = `Razorpay refund HTTP ${response.status}`;
      logger.warn(`[refundService] ${reason} for payment ${razorpayPaymentId}`);
      return { kind: 'failed', reason };
    }

    const payload = (await response.json()) as RazorpayRefundRecord;
    const refundId = asNonEmptyString(payload.id);
    const refundBankReferenceNumber = bankReferenceFromRefund(payload);
    const status = asNonEmptyLowercaseString(payload.status);

    if (status === 'processed' || status === 'pending') {
      logger.info(
        `[refundService] refund ${refundId ?? 'unknown'} for payment ` +
          `${razorpayPaymentId}: status=${status} amount=${amountPaise} paise`,
      );
      return {
        kind: 'processed',
        refundId,
        refundBankReferenceNumber,
        ...(status === 'pending' ? { refundStatus: 'pending' as const } : {}),
      };
    }

    const reason = `Razorpay refund returned an unexpected status: ${status ?? 'unknown'}`;
    logger.warn(`[refundService] ${reason} for payment ${razorpayPaymentId}`);
    return { kind: 'failed', reason };
  } catch (err) {
    const reason = 'Razorpay refund request was unreachable';
    logger.warn(
      `[refundService] ${reason} for payment ${razorpayPaymentId}:`,
      err,
    );
    return { kind: 'failed', reason };
  }
}

export type RefundLookup =
  | {
      kind: 'found';
      refundId: string;
      refundBankReferenceNumber?: string;
      refundStatus: 'pending' | 'processed';
    }
  | { kind: 'none' }
  | { kind: 'unknown'; reason: string };

export type PaymentCaptureLookup =
  | { kind: 'captured' }
  | { kind: 'uncaptured' }
  | { kind: 'unknown'; reason: string };

export async function lookupPaymentCaptureState(
  razorpayPaymentId: string,
): Promise<PaymentCaptureLookup> {
  const auth = await razorpayAuthHeader();
  if (!auth) {
    return {
      kind: 'unknown',
      reason: 'Razorpay credentials are not configured',
    };
  }

  try {
    const response = await fetch(
      `${RAZORPAY_PAYMENTS_URL}/${encodeURIComponent(razorpayPaymentId)}`,
      { headers: { Authorization: auth } },
    );

    if (!response.ok) {
      return {
        kind: 'unknown',
        reason: `Razorpay payment fetch HTTP ${response.status}`,
      };
    }

    const payload = (await response.json()) as { status?: unknown };
    const status = asNonEmptyLowercaseString(payload.status);

    if (status === 'captured') {
      return { kind: 'captured' };
    }
    if (
      status === 'authorized' ||
      status === 'created' ||
      status === 'attempted'
    ) {
      return { kind: 'uncaptured' };
    }

    return {
      kind: 'unknown',
      reason: `Razorpay payment status was ${status ?? 'unknown'}`,
    };
  } catch (err) {
    logger.warn(
      `[refundService] Razorpay payment fetch unreachable for ` +
        `${razorpayPaymentId}:`,
      err,
    );
    return {
      kind: 'unknown',
      reason: 'Razorpay payment fetch was unreachable',
    };
  }
}

export async function findExistingRazorpayRefund(
  razorpayPaymentId: string,
): Promise<RefundLookup> {
  const auth = await razorpayAuthHeader();
  if (!auth) {
    return {
      kind: 'unknown',
      reason: 'Razorpay credentials are not configured',
    };
  }

  try {
    const response = await fetch(
      `${RAZORPAY_PAYMENTS_URL}/${encodeURIComponent(razorpayPaymentId)}/refunds`,
      { headers: { Authorization: auth } },
    );

    if (!response.ok) {
      const reason = `Razorpay refunds list HTTP ${response.status}`;
      logger.warn(`[refundService] ${reason} for payment ${razorpayPaymentId}`);
      return { kind: 'unknown', reason };
    }

    const payload = (await response.json()) as { items?: unknown };
    const items = Array.isArray(payload.items)
      ? (payload.items as RazorpayRefundRecord[])
      : [];

    const processed = items.find(
      (item) => asNonEmptyLowercaseString(item.status) === 'processed',
    );
    const pending = items.find(
      (item) => asNonEmptyLowercaseString(item.status) === 'pending',
    );
    const adoptedRefund = processed ?? pending;
    const adopted = asNonEmptyString(adoptedRefund?.id);

    return adopted
      ? {
          kind: 'found',
          refundId: adopted,
          ...(bankReferenceFromRefund(adoptedRefund)
            ? {
                refundBankReferenceNumber:
                  bankReferenceFromRefund(adoptedRefund),
              }
            : {}),
          refundStatus:
            asNonEmptyLowercaseString(adoptedRefund?.status) === 'pending'
              ? 'pending'
              : 'processed',
        }
      : { kind: 'none' };
  } catch (err) {
    const reason = 'Razorpay refunds list was unreachable';
    logger.warn(
      `[refundService] ${reason} for payment ${razorpayPaymentId}:`,
      err,
    );
    return { kind: 'unknown', reason };
  }
}

function unrefundableReason(order: OrderDocument): string | null {
  if (!order.razorpayPaymentId) {
    return 'Order carries no Razorpay payment to refund';
  }
  const amountPaise = order.refundAmountPaise ?? order.amountPaise;
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return 'Order carries no refundable amount';
  }
  return null;
}

async function skipUnrefundableOrder(
  order: OrderDocument,
): Promise<RefundAttemptResult | null> {
  const unrefundable = unrefundableReason(order);
  if (unrefundable === null) {
    return null;
  }
  logger.info(
    `[refundService] order ${order.orderId}: refund skipped — ${unrefundable}`,
  );
  await markOrderRefundSkipped(order.orderId);
  return { kind: 'skipped', reason: unrefundable };
}

async function claimRefundAttempt(
  orderId: string,
  maxAttempts: number,
): Promise<RefundClaimOutcome> {
  const claim = await claimOrderRefundAttempt(orderId, maxAttempts);
  if (claim === 'exhausted') {
    logger.error(
      `[refundService] order ${orderId} exhausted its refund retry budget; ` +
        'manual intervention required',
    );
  }
  return claim;
}

async function attemptRefundForOrder(
  order: OrderDocument,
): Promise<RefundAttemptResult> {
  const unrefundableSkip = await skipUnrefundableOrder(order);
  if (unrefundableSkip !== null) {
    return unrefundableSkip;
  }

  const razorpayPaymentId = order.razorpayPaymentId as string;
  const amountPaise = order.refundAmountPaise ?? order.amountPaise;

  const capture = await lookupPaymentCaptureState(razorpayPaymentId);
  if (capture.kind === 'uncaptured') {
    const reason = 'Payment was authorized but never captured';
    logger.info(
      `[refundService] order ${order.orderId}: refund skipped — ${reason}`,
    );
    await markOrderRefundSkipped(order.orderId);
    return { kind: 'skipped', reason };
  }

  const existing = await findExistingRazorpayRefund(razorpayPaymentId);
  if (existing.kind === 'found') {
    logger.info(
      `[refundService] order ${order.orderId}: adopting existing Razorpay ` +
        `refund ${existing.refundId} for payment ${razorpayPaymentId}`,
    );
    await persistRefundResult(order.orderId, existing);
    return {
      kind: 'processed',
      refundId: existing.refundId,
      refundBankReferenceNumber: existing.refundBankReferenceNumber,
      ...(existing.refundStatus === 'pending'
        ? { refundStatus: 'pending' as const }
        : {}),
    };
  }
  if (existing.kind === 'unknown') {
    logger.warn(
      `[refundService] order ${order.orderId}: not creating a refund — ` +
        `${existing.reason}`,
    );
    await markOrderRefundFailed(order.orderId, existing.reason);
    return { kind: 'failed', reason: existing.reason };
  }

  const result = await createRazorpayRefund(razorpayPaymentId, amountPaise);

  if (result.kind === 'processed') {
    await persistRefundResult(order.orderId, result);
    return result;
  }

  await markOrderRefundFailed(order.orderId, result.reason);
  return result;
}

async function persistRefundResult(
  orderId: string,
  result: {
    refundId?: string;
    refundBankReferenceNumber?: string;
    refundStatus?: 'pending' | 'processed';
  },
): Promise<void> {
  if (result.refundStatus === 'pending') {
    await markOrderRefundProcessed(
      orderId,
      result.refundId,
      result.refundBankReferenceNumber,
      'pending',
    );
  } else if (result.refundBankReferenceNumber) {
    await markOrderRefundProcessed(
      orderId,
      result.refundId,
      result.refundBankReferenceNumber,
    );
  } else {
    await markOrderRefundProcessed(orderId, result.refundId);
  }
}

export async function refreshMissingRefundReferences(
  orders: OrderDocument[],
): Promise<void> {
  const candidates = orders
    .filter(
      (order) =>
        order.status === 'Cancelled' &&
        (order.refundStatus === 'pending' ||
          order.refundStatus === 'processed') &&
        !order.refundBankReferenceNumber &&
        Boolean(order.razorpayPaymentId),
    )
    .slice(0, 5);

  for (const order of candidates) {
    try {
      const refundReference = order.refundId
        ? await fetchRefundBankReferenceNumber(order.refundId)
        : undefined;
      const bankReferenceNumber =
        refundReference ??
        (order.razorpayPaymentId
          ? await fetchPaymentBankReferenceNumber(order.razorpayPaymentId)
          : undefined);
      if (bankReferenceNumber) {
        await markOrderRefundBankReferenceNumber(
          order.orderId,
          bankReferenceNumber,
        );
        order.refundBankReferenceNumber = bankReferenceNumber;
      }
    } catch (err) {
      logger.warn(
        `[refundService] bank reference refresh failed for ${order.orderId}:`,
        err,
      );
    }
  }
}

export async function requestRefundForOrder(
  orderId: string,
): Promise<RefundAttemptResult> {
  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return { kind: 'skipped', reason: 'Order no longer exists' };
  }

  const order = found.data;
  if (order.status !== 'Cancelled') {
    return { kind: 'skipped', reason: 'Order is not cancelled' };
  }
  if (order.refundStatus === 'processed') {
    return { kind: 'processed', refundId: order.refundId };
  }
  if (order.refundStatus === 'skipped') {
    return { kind: 'skipped', reason: 'Order refund was already skipped' };
  }

  const unrefundableSkip = await skipUnrefundableOrder(order);
  if (unrefundableSkip !== null) {
    return unrefundableSkip;
  }

  const claim = await claimRefundAttempt(orderId, getRefundRetryMaxAttempts());
  if (claim !== 'claimed') {
    return { kind: 'skipped', reason: `Refund attempt not claimed (${claim})` };
  }

  return attemptRefundForOrder(order);
}

export async function retryPendingRefunds(): Promise<void> {
  const maxAttempts = getRefundRetryMaxAttempts();
  const candidates = await listOrdersAwaitingRefund(maxAttempts);

  for (const order of candidates) {
    const claim = await claimRefundAttempt(order.orderId, maxAttempts);
    if (claim !== 'claimed') {
      continue;
    }

    try {
      await attemptRefundForOrder(order);
    } catch (err) {
      logger.error(
        `[refundService] refund retry failed for order ${order.orderId}:`,
        err,
      );
    }
  }

  const missingReferences = await listProcessedRefundsMissingBankReference();
  await refreshMissingRefundReferences(missingReferences);
}
