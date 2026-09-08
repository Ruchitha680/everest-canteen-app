import { createHmac, timingSafeEqual } from 'node:crypto';

import { getRazorpayWebhookSecret } from '../config/env';
import {
  getPaymentIntent,
  markPaymentIntentFailed,
} from '../models/paymentIntentModel';
import { createOrderForPaidIntent } from './orderService';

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

/** Razorpay sends a `sha256=<hex>` value (possibly several, comma-separated). */
function signaturesMatch(expected: string, provided: string): boolean {
  const candidates = provided
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.startsWith('sha256='))
    .map((part) => part.slice('sha256='.length));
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
 * Handles Razorpay webhook events (payment.captured / payment.failed). The webhook
 * is the hard authority that a payment was really captured: it builds the order
 * from the checkout's payment intent snapshot (never a mutable cart), exactly
 * like the client-confirm path, and is idempotent against duplicate deliveries.
 */
export async function handleRazorpayWebhook(
  rawBody: string,
  signatureHeader: string,
): Promise<void> {
  const secret = getRazorpayWebhookSecret();
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  if (!signaturesMatch(expected, signatureHeader)) {
    throw new WebhookSignatureError();
  }

  let payload: RazorpayWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    console.error('[Webhook] Ignoring unparseable payload body');
    return;
  }

  const event = typeof payload.event === 'string' ? payload.event : 'unknown';
  const entity = paymentEntity(payload);
  const razorpayPaymentId = asString(entity.id);
  const razorpayOrderId = asString(entity.order_id);

  if (event === PAYMENT_CAPTURED_EVENT) {
    if (!razorpayOrderId || !razorpayPaymentId) {
      console.warn(
        `[Webhook] payment.captured without order_id/payment id; ignoring (event=${event})`,
      );
      return;
    }
    await handlePaymentCaptured(razorpayOrderId, razorpayPaymentId, entity);
    return;
  }

  // UPI authorizes first and captures later; the order is created on capture
  // only, so log the pre-capture state instead of silently ignoring it.
  if (event === PAYMENT_AUTHORIZED_EVENT) {
    console.log(
      `[Webhook] payment.authorized for order ${razorpayOrderId} ` +
        `(payment ${razorpayPaymentId || 'unknown'}); awaiting capture`,
    );
    return;
  }

  if (event === PAYMENT_FAILED_EVENT) {
    if (razorpayOrderId && razorpayPaymentId) {
      await handlePaymentFailed(razorpayOrderId, razorpayPaymentId);
    }
    return;
  }

  console.log(`[Webhook] Ignoring unsupported event=${event}`);
}

async function handlePaymentCaptured(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  entity: RazorpayPaymentEntity,
): Promise<void> {
  const intent = await getPaymentIntent(razorpayOrderId);
  if (!intent) {
    console.warn(
      `[Webhook] No payment intent for order ${razorpayOrderId}; ignoring`,
    );
    return;
  }
  if (intent.status !== 'pending') {
    console.log(
      `[Webhook] paymentIntent ${razorpayOrderId} already ${intent.status}; ignoring duplicate delivery`,
    );
    return;
  }

  const paidAmount = asAmount(entity.amount);
  if (
    paidAmount !== undefined &&
    Math.abs(paidAmount - intent.amountPaise) > AMOUNT_DELTA_TOLERANCE_PAISE
  ) {
    console.error(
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
      console.error('[Webhook] Failed to mark mismatched intent failed:', err);
    }
    return;
  }

  const { order, created } = await createOrderForPaidIntent({
    intent,
    razorpayPaymentId,
  });
  console.log(
    `[Webhook] payment.captured ${razorpayOrderId}: ` +
      `${created ? 'created' : 'already exists'} order ${order.orderId}`,
  );
}

async function handlePaymentFailed(
  razorpayOrderId: string,
  razorpayPaymentId: string,
): Promise<void> {
  const intent = await getPaymentIntent(razorpayOrderId);
  if (!intent || intent.status !== 'pending') {
    console.log(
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
