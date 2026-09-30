import { getRefundRetryMaxAttempts } from '../config/env';
import {
  claimOrderRefundAttempt,
  findOrderByOrderId,
  listOrdersAwaitingRefund,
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
  | { kind: 'processed'; refundId?: string }
  | { kind: 'failed'; reason: string }
  | { kind: 'skipped'; reason: string };

/**
 * Shape of a Razorpay refund as returned by the refund API: the list endpoint
 * yields one of these per item. Distinct from the webhook `refund.entity`
 * shape, which carries `payment_id` instead of `status`.
 */
interface RazorpayRefundRecord {
  id?: unknown;
  status?: unknown;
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
    const status = asNonEmptyLowercaseString(payload.status);

    if (status === 'processed' || status === 'pending') {
      logger.info(
        `[refundService] refund ${refundId ?? 'unknown'} for payment ` +
          `${razorpayPaymentId}: status=${status} amount=${amountPaise} paise`,
      );
      return { kind: 'processed', refundId };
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
  | { kind: 'found'; refundId: string }
  | { kind: 'none' }
  | { kind: 'unknown'; reason: string };

export type PaymentCaptureLookup =
  | { kind: 'captured' }
  | { kind: 'uncaptured' }
  | { kind: 'unknown'; reason: string };

/**
 * Razorpay cannot refund a payment that was authorized but never captured.
 * We must distinguish that case from a transient failure so an uncaptured
 * payment is recorded as `skipped` instead of burning the retry budget.
 */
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
    const adopted =
      asNonEmptyString(processed?.id) ?? asNonEmptyString(pending?.id);

    return adopted ? { kind: 'found', refundId: adopted } : { kind: 'none' };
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

/**
 * Marks an order's refund as permanently skipped when the order can never be
 * refunded, and returns the skip result. Returns `null` when the order is
 * refundable, in which case the caller carries on.
 *
 * Deliberately does not claim a retry attempt: an unrefundable order must not
 * consume any of its refund retry budget.
 */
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

/**
 * Claims one refund retry attempt for an order, logging when the retry budget is
 * exhausted. Callers decide what a non-claim means for them: the user-initiated
 * path returns a skip result, the batch sweep simply moves on to the next order.
 */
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
    await markOrderRefundProcessed(order.orderId, existing.refundId);
    return { kind: 'processed', refundId: existing.refundId };
  }
  if (existing.kind === 'unknown') {
    // We could not prove a refund does not already exist, so creating one now
    // could double-refund the customer. Fail this attempt and retry later.
    logger.warn(
      `[refundService] order ${order.orderId}: not creating a refund — ` +
        `${existing.reason}`,
    );
    await markOrderRefundFailed(order.orderId, existing.reason);
    return { kind: 'failed', reason: existing.reason };
  }

  const result = await createRazorpayRefund(razorpayPaymentId, amountPaise);

  if (result.kind === 'processed') {
    await markOrderRefundProcessed(order.orderId, result.refundId);
    return result;
  }

  await markOrderRefundFailed(order.orderId, result.reason);
  return result;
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
}
