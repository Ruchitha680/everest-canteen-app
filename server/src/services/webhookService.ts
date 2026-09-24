import { createHmac, timingSafeEqual } from 'node:crypto';

import { getRazorpayWebhookSecret } from '../config/env';
import {
  getPaymentIntent,
  markPaymentIntentFailed,
} from '../models/paymentIntentModel';
import { createOrderForPaidIntent } from './orderService';
import { logger } from '../utils/logger';

export class WebhookSignatureError extends Error {
  constructor() {
    super('Invalid webhook signature');
    this.name = 'WebhookSignatureError';
  }
}

const PAYMENT_AUTHORIZED_EVENT = 'payment.authorized';
const PAYMENT_CAPTURED_EVENT = 'payment.captured';
const PAYMENT_FAILED_EVENT = 'payment.failed';

// UPI captures can differ from the intent amount by a few paise; tolerate a
// small delta so a legitimate payment is never refused as tampered.
const AMOUNT_DELTA_TOLERANCE_PAISE = 100;

/**
 * Accepts a Razorpay signature payload (possibly several comma-separated) in
 * either the documented `sha256=<hex>` form or bare `<hex>` (some server-side
 * layers hand the value to the function without the algorithm prefix).
 */
function signaturesMatch(expected: string, provided: string): boolean {
  const candidates = provided
    .split(',')
    .map((part) => part.trim())
    .map((part) =>
      part.startsWith('sha256=') ? part.slice('sha256='.length) : part,
    );
  return candidates.some((candidate) => {
    const expectedBytes = Buffer.from(expected, 'utf8');
    const providedBytes = Buffer.from(candidate, 'utf8');
    if (expectedBytes.length !== providedBytes.length) {
      return false;
    }
    return timingSafeEqual(expectedBytes, providedBytes);
  });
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
  };
}

function paymentEntity(payload: RazorpayWebhookPayload): RazorpayPaymentEntity {
  const inner = payload?.payload?.payment?.entity;
  return inner ? { ...inner } : {};
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function asAmount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(value)
    : undefined;
}

/**
 * Verifies the Razorpay webhook signature against the configured webhook
 * secret (RAZORPAY_WEBHOOK_SECRET from Secret Manager, falling back to the
 * Razorpay key secret), returning the secret that matched.
 */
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

/**
 * Handles Razorpay webhook events (payment.captured / payment.failed). The webhook
 * is the hard authority that a payment was really captured: it builds the order
 * from the checkout's payment intent snapshot (never a mutable cart), exactly
 * like the client-confirm path, and is idempotent against duplicate deliveries.
 */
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
  const razorpayPaymentId = asString(entity.id);
  const razorpayOrderId = asString(entity.order_id);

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

    // UPI debits the customer's account at authorization time, so an
    // authorized UPI payment is money already received. Create the order
    // immediately (idempotent against payment.captured and the client) rather
    // than waiting for a capture event that some UPI payments never emit
    // (Razorpay issue #430: payments stuck in "Authorized" with funds gone).
    if (entity.method === 'upi') {
      await handlePaidPayment(razorpayOrderId, razorpayPaymentId, entity);
      return;
    }

    // Non-UPI methods authorize first and capture later; the order is created
    // on capture only, so log the pre-capture state instead of acting on it.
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

  logger.info(`[Webhook] Ignoring unsupported event=${event}`);
}

async function handlePaidPayment(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  entity: RazorpayPaymentEntity,
): Promise<void> {
  const intent = await getPaymentIntent(razorpayOrderId);
  if (!intent) {
    logger.warn(
      `[Webhook] No payment intent for order ${razorpayOrderId}; ignoring`,
    );
    return;
  }
  if (intent.status !== 'pending') {
    logger.info(
      `[Webhook] paymentIntent ${razorpayOrderId} already ${intent.status}; ignoring duplicate delivery`,
    );
    return;
  }

  const paidAmount = asAmount(entity.amount);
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
