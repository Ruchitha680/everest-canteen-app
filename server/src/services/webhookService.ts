import { createHmac } from 'node:crypto';

import { getRazorpayWebhookSecret } from '../config/env';
import {
  getPaymentIntent,
  markPaymentIntentFailed,
} from '../models/paymentIntentModel';
import { markOrderRefundByPaymentId } from '../models/orderModel';
import { createOrderForPaidIntent } from './orderService';
import { verifyCapturedPayment } from './razorpayPayments';
import type { PaymentIntent } from '../types/payments';
import { asNonEmptyString, asRoundedAmount } from '../utils/coercion';
import { timingSafeEquals } from '../utils/timingSafeEquals';
import { logger } from '../utils/logger';
import {
  fetchPaymentBankReferenceNumber,
  fetchRefundBankReferenceNumber,
} from './refundService';

export class WebhookSignatureError extends Error {
  constructor() {
    super('Invalid webhook signature');
    this.name = 'WebhookSignatureError';
  }
}

const PAYMENT_AUTHORIZED_EVENT = 'payment.authorized';
const PAYMENT_CAPTURED_EVENT = 'payment.captured';
const PAYMENT_FAILED_EVENT = 'payment.failed';
const REFUND_PROCESSED_EVENT = 'refund.processed';
const REFUND_FAILED_EVENT = 'refund.failed';

const AMOUNT_DELTA_TOLERANCE_PAISE = 100;

function signaturesMatch(expected: string, provided: string): boolean {
  const candidates = provided
    .split(',')
    .map((part) => part.trim())
    .map((part) =>
      part.startsWith('sha256=') ? part.slice('sha256='.length) : part,
    );
  return candidates.some((candidate) => timingSafeEquals(expected, candidate));
}

interface RazorpayPaymentEntity {
  id?: unknown;
  order_id?: unknown;
  amount?: unknown;
  status?: unknown;
  method?: unknown;
}

interface RazorpayWebhookPayload {
  event?: unknown;
  payload?: {
    payment?: {
      entity?: RazorpayPaymentEntity;
    };
    refund?: {
      entity?: RazorpayRefundWebhookEntity;
    };
  };
}

interface RazorpayRefundWebhookEntity {
  id?: unknown;
  payment_id?: unknown;
  acquirer_data?: { rrn?: unknown; arn?: unknown; utr?: unknown } | null;
}

function paymentEntity(payload: RazorpayWebhookPayload): RazorpayPaymentEntity {
  const inner = payload?.payload?.payment?.entity;
  return inner ? { ...inner } : {};
}

function refundEntity(
  payload: RazorpayWebhookPayload,
): RazorpayRefundWebhookEntity {
  const inner = payload?.payload?.refund?.entity;
  return inner ? { ...inner } : {};
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string,
): string {
  const secret = getRazorpayWebhookSecret();
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  if (!signaturesMatch(expected, signatureHeader)) {
    throw new WebhookSignatureError();
  }
  return secret;
}

export async function handleRazorpayWebhook(
  rawBody: string,
  signatureHeader: string,
): Promise<void> {
  verifyRazorpayWebhookSignature(rawBody, signatureHeader);

  let payload: RazorpayWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    logger.error('[Webhook] Ignoring unparseable payload body');
    return;
  }

  const event = typeof payload.event === 'string' ? payload.event : 'unknown';
  const entity = paymentEntity(payload);
  const razorpayPaymentId = asNonEmptyString(entity.id);
  const razorpayOrderId = asNonEmptyString(entity.order_id);

  if (event === PAYMENT_CAPTURED_EVENT) {
    if (!razorpayOrderId || !razorpayPaymentId) {
      logger.warn(
        `[Webhook] payment.captured without order_id/payment id; ignoring (event=${event})`,
      );
      return;
    }
    await handlePaidPayment(razorpayOrderId, razorpayPaymentId, entity);
    return;
  }

  if (event === PAYMENT_AUTHORIZED_EVENT) {
    if (!razorpayOrderId || !razorpayPaymentId) {
      logger.warn(
        `[Webhook] payment.authorized without order_id/payment id; ignoring`,
      );
      return;
    }

    if (entity.method === 'upi') {
      await handleAuthorizedPayment(razorpayOrderId, razorpayPaymentId, entity);
      return;
    }

    logger.info(
      `[Webhook] payment.authorized for order ${razorpayOrderId} ` +
        `(payment ${razorpayPaymentId}); awaiting capture`,
    );
    return;
  }

  if (event === PAYMENT_FAILED_EVENT) {
    if (razorpayOrderId && razorpayPaymentId) {
      await handlePaymentFailed(razorpayOrderId, razorpayPaymentId);
    }
    return;
  }

  if (event === REFUND_PROCESSED_EVENT || event === REFUND_FAILED_EVENT) {
    const refund = refundEntity(payload);
    const refundPaymentId =
      asNonEmptyString(refund.payment_id) ?? razorpayPaymentId;
    const refundId = asNonEmptyString(refund.id);
    const acquirerData = refund.acquirer_data;
    let refundBankReferenceNumber =
      asNonEmptyString(acquirerData?.rrn) ??
      asNonEmptyString(acquirerData?.arn) ??
      asNonEmptyString(acquirerData?.utr);

    if (!refundPaymentId) {
      logger.warn(
        `[Webhook] ${event} without a payment id; ignoring (event=${event})`,
      );
      return;
    }

    if (
      !refundBankReferenceNumber &&
      refundId &&
      event === REFUND_PROCESSED_EVENT
    ) {
      refundBankReferenceNumber =
        await fetchRefundBankReferenceNumber(refundId);
    }
    if (!refundBankReferenceNumber && event === REFUND_PROCESSED_EVENT) {
      refundBankReferenceNumber =
        await fetchPaymentBankReferenceNumber(refundPaymentId);
    }

    await handleRefundSettled(
      refundPaymentId,
      event === REFUND_PROCESSED_EVENT ? 'processed' : 'failed',
      refundId,
      refundBankReferenceNumber,
    );
    return;
  }

  logger.info(`[Webhook] Ignoring unsupported event=${event}`);
}

async function handleRefundSettled(
  razorpayPaymentId: string,
  refundStatus: 'processed' | 'failed',
  refundId?: string,
  refundBankReferenceNumber?: string,
): Promise<void> {
  if (refundBankReferenceNumber) {
    await markOrderRefundByPaymentId(
      razorpayPaymentId,
      refundStatus,
      refundId,
      refundBankReferenceNumber,
    );
  } else {
    await markOrderRefundByPaymentId(razorpayPaymentId, refundStatus, refundId);
  }
  logger.info(
    `[Webhook] refund.${refundStatus} for payment ${razorpayPaymentId} ` +
      `(refund ${refundId ?? 'unknown'}) reconciled`,
  );
}

async function pendingIntentForPayment(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  entity: RazorpayPaymentEntity,
): Promise<PaymentIntent | null> {
  const intent = await getPaymentIntent(razorpayOrderId);
  if (!intent) {
    logger.warn(
      `[Webhook] No payment intent for order ${razorpayOrderId}; ignoring`,
    );
    return null;
  }
  if (intent.status !== 'pending') {
    logger.info(
      `[Webhook] paymentIntent ${razorpayOrderId} already ${intent.status}; ignoring duplicate delivery`,
    );
    return null;
  }

  const paidAmount = asRoundedAmount(entity.amount);
  if (
    paidAmount !== undefined &&
    Math.abs(paidAmount - intent.amountPaise) > AMOUNT_DELTA_TOLERANCE_PAISE
  ) {
    logger.error(
      `[Webhook] Amount mismatch for order ${razorpayOrderId}: ` +
        `paid ${paidAmount} paise vs intent ${intent.amountPaise} paise; ` +
        'refusing to create an order from this payment',
    );
    try {
      await markPaymentIntentFailed(
        razorpayOrderId,
        razorpayPaymentId,
        'webhook amount mismatch',
      );
    } catch (err) {
      logger.error('[Webhook] Failed to mark mismatched intent failed:', err);
    }
    return null;
  }

  return intent;
}

async function handlePaidPayment(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  entity: RazorpayPaymentEntity,
): Promise<void> {
  const intent = await pendingIntentForPayment(
    razorpayOrderId,
    razorpayPaymentId,
    entity,
  );
  if (!intent) {
    return;
  }

  const { order, created } = await createOrderForPaidIntent({
    intent,
    razorpayPaymentId,
  });
  logger.info(
    `[Webhook] paid ${razorpayOrderId}: ` +
      `${created ? 'created' : 'already exists'} order ${order.orderId}`,
  );
}

async function handleAuthorizedPayment(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  entity: RazorpayPaymentEntity,
): Promise<void> {
  const intent = await pendingIntentForPayment(
    razorpayOrderId,
    razorpayPaymentId,
    entity,
  );
  if (!intent) {
    return;
  }

  const verification = await verifyCapturedPayment({
    razorpayOrderId,
    razorpayPaymentId,
    expectedAmountPaise: intent.amountPaise,
  });

  if (verification.kind !== 'paid') {
    logger.info(
      `[Webhook] payment.authorized for order ${razorpayOrderId} ` +
        `(payment ${razorpayPaymentId}); awaiting capture ` +
        `(${verification.kind}: ${verification.reason})`,
    );
    return;
  }

  const { order, created } = await createOrderForPaidIntent({
    intent,
    razorpayPaymentId,
  });
  logger.info(
    `[Webhook] captured ${razorpayOrderId}: ` +
      `${created ? 'created' : 'already exists'} order ${order.orderId}`,
  );
}

async function handlePaymentFailed(
  razorpayOrderId: string,
  razorpayPaymentId: string,
): Promise<void> {
  const intent = await getPaymentIntent(razorpayOrderId);
  if (!intent || intent.status !== 'pending') {
    logger.info(
      `[Webhook] payment.failed for ${razorpayOrderId} (status=${intent?.status ?? 'no intent'}); ignoring`,
    );
    return;
  }
  await markPaymentIntentFailed(
    razorpayOrderId,
    razorpayPaymentId,
    'webhook payment.failed',
  );
}
