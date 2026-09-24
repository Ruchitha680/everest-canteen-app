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

const AMOUNT_DELTA_TOLERANCE_PAISE = 100;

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

    if (entity.method === 'upi') {
      await handlePaidPayment(razorpayOrderId, razorpayPaymentId, entity);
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
