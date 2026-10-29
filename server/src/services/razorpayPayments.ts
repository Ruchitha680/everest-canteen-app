import {
  RAZORPAY_ORDERS_URL,
  RAZORPAY_PAYMENTS_URL,
  razorpayAuthHeader,
} from './razorpayClient';
import type { RazorpayOrderPayment } from './razorpayClient';
import { logger } from '../utils/logger';

export const AMOUNT_DELTA_TOLERANCE_PAISE = 100;

export interface RazorpayPaymentRecord extends RazorpayOrderPayment {
  order_id?: unknown;
  amount?: unknown;
  method?: unknown;
}

export type PaymentMatch = { ok: true } | { ok: false; reason: string };

export type PaymentVerification =
  | { kind: 'paid' }
  | { kind: 'not-paid'; reason: string }
  | { kind: 'unavailable'; reason: string };

function paymentAmountPaise(payment: RazorpayPaymentRecord): number | null {
  return typeof payment.amount === 'number' && Number.isFinite(payment.amount)
    ? Math.round(payment.amount)
    : null;
}

export function paymentMatchesIntent(input: {
  payment: RazorpayPaymentRecord;
  razorpayOrderId: string;
  expectedAmountPaise: number;
}): PaymentMatch {
  const { payment, razorpayOrderId, expectedAmountPaise } = input;

  if (
    typeof payment.order_id === 'string' &&
    payment.order_id.length > 0 &&
    payment.order_id !== razorpayOrderId
  ) {
    return { ok: false, reason: 'payment belongs to a different order' };
  }

  const amountPaise = paymentAmountPaise(payment);
  if (
    amountPaise !== null &&
    Math.abs(amountPaise - expectedAmountPaise) > AMOUNT_DELTA_TOLERANCE_PAISE
  ) {
    return { ok: false, reason: 'payment amount does not match the intent' };
  }

  return { ok: true };
}

export async function fetchRazorpayOrderPayments(
  razorpayOrderId: string,
): Promise<RazorpayPaymentRecord[]> {
  const auth = await razorpayAuthHeader();
  if (!auth) {
    return [];
  }

  try {
    const response = await fetch(
      `${RAZORPAY_ORDERS_URL}/${encodeURIComponent(razorpayOrderId)}/payments`,
      {
        headers: {
          Authorization: auth,
        },
      },
    );

    if (!response.ok) {
      logger.warn(
        `[razorpayPayments] Razorpay payments fetch HTTP ${response.status} ` +
          `for order ${razorpayOrderId}`,
      );
      return [];
    }

    const payload = (await response.json()) as { items?: unknown };
    return Array.isArray(payload.items)
      ? (payload.items as RazorpayPaymentRecord[])
      : [];
  } catch (err) {
    logger.warn(
      `[razorpayPayments] Razorpay payments fetch unreachable for order ` +
        `${razorpayOrderId}:`,
      err,
    );
    return [];
  }
}

export async function fetchRazorpayPayment(
  razorpayPaymentId: string,
): Promise<RazorpayPaymentRecord | null> {
  const auth = await razorpayAuthHeader();
  if (!auth) {
    return null;
  }

  try {
    const response = await fetch(
      `${RAZORPAY_PAYMENTS_URL}/${encodeURIComponent(razorpayPaymentId)}`,
      {
        headers: {
          Authorization: auth,
        },
      },
    );

    if (!response.ok) {
      logger.warn(
        `[razorpayPayments] Razorpay payment fetch HTTP ${response.status} ` +
          `for payment ${razorpayPaymentId}`,
      );
      return null;
    }

    return (await response.json()) as RazorpayPaymentRecord;
  } catch (err) {
    logger.warn(
      `[razorpayPayments] Razorpay payment fetch unreachable for payment ` +
        `${razorpayPaymentId}:`,
      err,
    );
    return null;
  }
}

export async function captureRazorpayPayment(
  paymentId: string,
  amountPaise: number,
): Promise<boolean> {
  const auth = await razorpayAuthHeader();
  if (!auth) {
    return false;
  }

  try {
    const response = await fetch(
      `${RAZORPAY_PAYMENTS_URL}/${encodeURIComponent(paymentId)}/capture`,
      {
        method: 'POST',
        headers: {
          Authorization: auth,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
        }),
      },
    );

    if (!response.ok) {
      logger.warn(
        `[razorpayPayments] Razorpay capture HTTP ${response.status} ` +
          `for payment ${paymentId}`,
      );
      return false;
    }

    const payload = (await response.json()) as { status?: unknown };
    const captured = payload.status === 'captured';
    logger.info(
      `[razorpayPayments] Razorpay capture ${paymentId}: ` +
        `status=${String(payload.status)}`,
    );
    return captured;
  } catch (err) {
    logger.warn(
      `[razorpayPayments] Razorpay capture unreachable for payment ` +
        `${paymentId}:`,
      err,
    );
    return false;
  }
}

async function captureAuthorizedPayment(
  payment: RazorpayPaymentRecord,
  razorpayPaymentId: string,
  expectedAmountPaise: number,
): Promise<boolean> {
  const amountPaise = paymentAmountPaise(payment) ?? expectedAmountPaise;
  const captured = await captureRazorpayPayment(razorpayPaymentId, amountPaise);
  if (captured) {
    return true;
  }

  const refreshed = await fetchRazorpayPayment(razorpayPaymentId);
  return refreshed?.status === 'captured';
}

export async function verifyCapturedPayment(input: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  expectedAmountPaise: number;
}): Promise<PaymentVerification> {
  const payment = await fetchRazorpayPayment(input.razorpayPaymentId);
  if (!payment) {
    return {
      kind: 'unavailable',
      reason: 'Razorpay payment could not be fetched',
    };
  }

  const match = paymentMatchesIntent({
    payment,
    razorpayOrderId: input.razorpayOrderId,
    expectedAmountPaise: input.expectedAmountPaise,
  });
  if (!match.ok) {
    return { kind: 'not-paid', reason: match.reason };
  }

  if (payment.status === 'captured') {
    return { kind: 'paid' };
  }

  if (payment.status === 'authorized') {
    const captured = await captureAuthorizedPayment(
      payment,
      input.razorpayPaymentId,
      input.expectedAmountPaise,
    );
    if (captured) {
      return { kind: 'paid' };
    }
    return {
      kind: 'not-paid',
      reason: 'payment is authorized but could not be captured',
    };
  }

  return {
    kind: 'not-paid',
    reason: `payment status ${String(payment.status)}`,
  };
}
