import { createHmac, timingSafeEqual } from 'node:crypto';

import { getCanteenFirestore } from '../config/firebase';
import { getRazorpayKeyId, getRazorpayKeySecret } from '../config/env';
import {
  claimPaymentIntentAndCreateOrder,
  getPaymentIntent,
} from '../models/paymentIntentModel';
import {
  findOrderByOrderId,
  listConfirmedOrdersNewestFirst,
  listDoneOrdersDescending,
  listOrdersByUid,
  orderWithinRetention,
  transitionOrderToDone,
} from '../models/orderModel';
import { normalizeIndianPhone } from '../utils/phone';
import type { ConfirmPaymentRequest, PaymentIntent } from '../types/payments';
import type {
  OrderDocument,
  OrderLineItem,
  OrderResponse,
  OrdersListResponse,
} from '../types/order';
import type { UserDocument } from '../types/user';
import {
  sendOrderCompletedNotification,
  sendOrderPlacedNotification,
} from './notificationService';
import { emitOrdersChange } from './ordersEvents';

export class OrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderValidationError';
  }
}

const RAZORPAY_PAYMENTS_URL = 'https://api.razorpay.com/v1/payments';
const RAZORPAY_ORDERS_URL = 'https://api.razorpay.com/v1/orders';

function signaturesMatch(expected: string, provided: string): boolean {
  const expectedBytes = Buffer.from(expected, 'utf8');
  const providedBytes = Buffer.from(provided, 'utf8');

  if (expectedBytes.length !== providedBytes.length) {
    return false;
  }

  return timingSafeEqual(expectedBytes, providedBytes);
}

async function razorpayAuthHeader(): Promise<string | null> {
  let keyId: string;
  let keySecret: string;

  try {
    keyId = getRazorpayKeyId();
    keySecret = getRazorpayKeySecret();
  } catch {
    return null;
  }

  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

interface RazorpayOrderPayment {
  id?: unknown;
  status?: unknown;
}

async function fetchRazorpayOrderPayments(
  razorpayOrderId: string,
): Promise<RazorpayOrderPayment[]> {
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
      console.warn(
        `[orderService] Razorpay payments fetch HTTP ${response.status} ` +
          `for order ${razorpayOrderId}`,
      );
      return [];
    }

    const payload = (await response.json()) as { items?: unknown };
    return Array.isArray(payload.items)
      ? (payload.items as RazorpayOrderPayment[])
      : [];
  } catch (err) {
    console.warn(
      `[orderService] Razorpay payments fetch unreachable for order ` +
        `${razorpayOrderId}:`,
      err,
    );
    return [];
  }
}

/**
 * Settles an authorized Razorpay payment (funds are debited from the customer
 * at authorization for UPI and cards). Returns true only when the payment
 * actually transitioned to `captured`.
 */
async function captureRazorpayPayment(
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
      console.warn(
        `[orderService] Razorpay capture HTTP ${response.status} ` +
          `for payment ${paymentId}`,
      );
      return false;
    }

    const payload = (await response.json()) as { status?: unknown };
    const captured = payload.status === 'captured';
    console.log(
      `[orderService] Razorpay capture ${paymentId}: ` +
        `status=${payload.status}`,
    );
    return captured;
  } catch (err) {
    console.warn(
      `[orderService] Razorpay capture unreachable for payment ` +
        `${paymentId}:`,
      err,
    );
    return false;
  }
}

/**
 * Picks the payment we can build an order from. A payment that is already
 * captured wins; otherwise an authorized payment that can be captured is used.
 */
function selectCaptureablePayment(
  payments: RazorpayOrderPayment[],
): RazorpayOrderPayment | null {
  const captured = payments.find((payment) => payment.status === 'captured');
  if (captured) {
    return captured;
  }
  return payments.find((payment) => payment.status === 'authorized') ?? null;
}

async function getUserProfileForOrder(
  uid: string,
  email?: string,
): Promise<{
  userName?: string;
  userPhone?: string;
}> {
  let fullName: unknown;
  let phoneNumber: unknown;

  try {
    const snapshot = await getCanteenFirestore().doc(`users/${uid}`).get();

    fullName = snapshot.get('fullName');
    phoneNumber = snapshot.get('phoneNumber');
  } catch (error) {
    console.error(
      `[orderService] Failed to resolve profile for uid=${uid} at order time`,
      error,
    );

    fullName = undefined;
    phoneNumber = undefined;
  }

  const name =
    typeof fullName === 'string' && fullName.trim().length > 0
      ? fullName.trim()
      : undefined;

  // If the profile document is missing/empty, we still want a resolvable link
  // on the order so an authenticated member never shows as "Unknown member".
  // Fall back to the verified token's email local-part.
  const fallbackName =
    name ??
    (typeof email === 'string' && email.includes('@')
      ? email.slice(0, email.indexOf('@')).trim()
      : undefined);

  return {
    userName: fallbackName,
    userPhone:
      typeof phoneNumber === 'string' && phoneNumber.trim().length > 0
        ? (normalizeIndianPhone(phoneNumber.trim()) ?? phoneNumber.trim())
        : undefined,
  };
}

async function verifyPaymentSoft(razorpayPaymentId: string): Promise<void> {
  // Soft verification (defense-in-depth, never a blocker): the Razorpay
  // webhook is the hard authority for "this payment was really captured".
  // Any failure here (provider down, rate-limited, slow) must NOT reject
  // a genuinely-paid order on the client-confirm path.

  let keyId: string;
  let keySecret: string;

  try {
    keyId = getRazorpayKeyId();
    keySecret = getRazorpayKeySecret();
  } catch {
    return;
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  try {
    const response = await fetch(
      `${RAZORPAY_PAYMENTS_URL}/${encodeURIComponent(razorpayPaymentId)}`,
      {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      },
    );

    if (!response.ok) {
      console.warn(
        `[orderService] Razorpay verification HTTP ${response.status} ` +
          `for ${razorpayPaymentId}; proceeding on signature authority`,
      );

      return;
    }

    const payload = (await response.json()) as {
      status?: unknown;
    };

    if (payload.status !== 'captured') {
      console.warn(
        `[orderService] Payment ${razorpayPaymentId} reports status ` +
          `${JSON.stringify(payload.status)}; proceeding on signature authority`,
      );
    }
  } catch (err) {
    console.warn(
      `[orderService] Razorpay verification unreachable for ` +
        `${razorpayPaymentId}; proceeding on signature authority`,
      err,
    );
  }
}

/**
 * Builds a Confirmed order from a payment intent snapshot and atomically
 * claims the intent.
 *
 * This function is idempotent:
 * - Client confirmation can call it.
 * - Razorpay webhook can call it.
 * - Concurrent calls converge on exactly one order.
 *
 * Only the first successful claim creates the order and sends the
 * order-placed notification.
 */
export async function createOrderForPaidIntent(input: {
  intent: PaymentIntent;
  razorpayPaymentId: string;
  email?: string;
  customerName?: string;
  customerPhone?: string;
  fcmToken?: string;
}): Promise<{
  order: OrderDocument;
  created: boolean;
}> {
  const { intent, razorpayPaymentId, email } = input;

  // IMPORTANT:
  // Build the order from the payment intent snapshot rather than reading
  // fresh menu prices during payment confirmation.
  //
  // This guarantees that the order amount matches the amount that was
  // actually charged at checkout, even if a menu price changes afterward.
  const items: OrderLineItem[] = intent.items.map((entry) => ({
    itemId: entry.itemId,
    name: entry.name,
    unitPriceRupees: entry.unitPriceRupees,
    quantity: entry.quantity,
    lineAmountPaise: Math.round(entry.unitPriceRupees * 100) * entry.quantity,
  }));

  const amountPaise = items.reduce(
    (sum, line) => sum + line.lineAmountPaise,
    0,
  );

  const userProfile = await getUserProfileForOrder(intent.uid, email);

  const customerName =
    typeof input.customerName === 'string' ? input.customerName.trim() : '';

  const customerPhone =
    typeof input.customerPhone === 'string' ? input.customerPhone.trim() : '';

  const buildOrder = (orderId: string): OrderDocument => ({
    orderId,
    uid: intent.uid,

    ...(userProfile.userName ? { userName: userProfile.userName } : {}),

    ...(userProfile.userPhone ? { userPhone: userProfile.userPhone } : {}),

    // Fall back to the caller-provided snapshot when the server-side
    // profile lookup found nothing.
    ...(userProfile.userName
      ? {}
      : customerName
        ? { userName: customerName }
        : {}),

    ...(userProfile.userPhone
      ? {}
      : customerPhone
        ? { userPhone: customerPhone }
        : {}),

    status: 'Confirmed',
    createdAt: new Date().toISOString(),
    items,
    amountPaise,
    currency: 'INR',
    razorpayOrderId: intent.razorpayOrderId,
    razorpayPaymentId,
  });

  /*
   * Atomically claim the payment intent and create the order.
   *
   * This is the key idempotency protection:
   *
   * Client confirmation
   *          |
   *          v
   * claimPaymentIntentAndCreateOrder()
   *          ^
   *          |
   * Razorpay webhook
   *
   * Only one request will actually create the order.
   */
  const claim = await claimPaymentIntentAndCreateOrder(
    intent.razorpayOrderId,
    razorpayPaymentId,
    buildOrder,
  );

  /*
   * Only the first claim triggers a notification.
   *
   * A duplicate client request or duplicate webhook delivery receives
   * the existing order and does not send another notification.
   */
  if (claim.kind === 'created') {
    emitOrdersChange({ uid: intent.uid });
    /*
     * IMPORTANT:
     * Await the notification before returning the HTTP response.
     *
     * Firebase Cloud Functions can terminate execution after the response
     * is sent, so fire-and-forget promises may not finish.
     *
     * Notification failures are swallowed so they never fail or roll back
     * an otherwise successful order.
     */
    try {
      const userDoc = await getCanteenFirestore()
        .collection('users')
        .doc(intent.uid)
        .get();

      if (userDoc.exists) {
        const user = userDoc.data() as UserDocument;

        await sendOrderPlacedNotification(
          claim.order,
          user,
          typeof input.fcmToken === 'string' ? input.fcmToken : undefined,
        );
      } else {
        console.warn(
          `[Order] User doc not found for uid ${intent.uid}, ` +
            `skipping notification`,
        );
      }
    } catch (err) {
      console.error('[Order] Error triggering notification:', err);
    }
  }

  return {
    order: claim.order,
    created: claim.kind === 'created',
  };
}

/**
 * Confirms a Razorpay payment from the client.
 *
 * Flow:
 *
 * 1. Validate payment confirmation fields.
 * 2. Verify Razorpay payment signature.
 * 3. Load the server-side payment intent.
 * 4. Verify the payment intent belongs to the authenticated user.
 * 5. Soft-check the Razorpay payment status.
 * 6. Atomically create/claim the order using the payment intent snapshot.
 *
 * The same order creation function is also used by the webhook handler,
 * preventing duplicate orders and resolving races between client
 * confirmation and webhook delivery.
 */
export async function confirmPaymentAndCreateOrder(
  uid: string,
  rawConfirmation: unknown,
  email?: string,
): Promise<OrderResponse> {
  const body = (rawConfirmation ?? {}) as Partial<ConfirmPaymentRequest>;

  const razorpayOrderId =
    typeof body.razorpayOrderId === 'string' ? body.razorpayOrderId.trim() : '';

  const razorpayPaymentId =
    typeof body.razorpayPaymentId === 'string'
      ? body.razorpayPaymentId.trim()
      : '';

  const razorpaySignature =
    typeof body.razorpaySignature === 'string'
      ? body.razorpaySignature.trim()
      : '';

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    throw new OrderValidationError('Missing payment confirmation fields');
  }

  /*
   * Razorpay payment signature:
   *
   * HMAC_SHA256(
   *   razorpay_order_id + "|" + razorpay_payment_id,
   *   RAZORPAY_KEY_SECRET
   * )
   */
  const secret = getRazorpayKeySecret();

  const expectedSignature = createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  if (!signaturesMatch(expectedSignature, razorpaySignature)) {
    throw new OrderValidationError('Invalid payment signature');
  }

  /*
   * Never build the order from client-provided cart/menu data here.
   *
   * The PaymentIntent contains the server-side snapshot that was used
   * to create the Razorpay order.
   */
  const intent = await getPaymentIntent(razorpayOrderId);

  if (!intent) {
    throw new OrderValidationError(
      'Cannot confirm this payment: the checkout session could not be found',
    );
  }

  /*
   * Prevent one authenticated user from confirming another user's
   * payment intent.
   */
  if (intent.uid !== uid) {
    throw new OrderValidationError(
      'Cannot confirm this payment: checkout session belongs to another user',
    );
  }

  /*
   * Defense-in-depth check against Razorpay.
   *
   * This intentionally does not block the order if Razorpay's API is
   * temporarily unavailable. The webhook remains the provider-side
   * payment authority.
   */
  await verifyPaymentSoft(razorpayPaymentId);

  /*
   * Centralized, idempotent order creation.
   *
   * The webhook handler should call the same function so that whichever
   * arrives first wins and both paths converge on one Firestore order.
   */
  const { order } = await createOrderForPaidIntent({
    intent,
    razorpayPaymentId,
    email,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    fcmToken: body.fcmToken,
  });

  return { order };
}

export type ResolvePaymentResult =
  { paid: true; orderId: string } | { paid: false };

/**
 * Resolves a checkout that closed without a client-side success signal (the
 * classic iOS Safari / mobile-web UPI redirect where Razorpay's in-page
 * handler is lost). The server asks Razorpay directly:
 *
 * - intent already fulfilled → paid (a concurrent webhook/client won)
 * - payment captured → creates the order from the intent snapshot
 * - payment authorized → settles it via capture, then creates the order
 * - otherwise → not paid (no money moved; the user can safely retry)
 *
 * Order creation is idempotent and shared with the webhook + client confirm
 * paths, so whichever authority wins first converges on one Confirmed order.
 */
export async function resolvePaymentStatus(
  razorpayOrderId: string,
  uid: string,
  options?: { email?: string; fcmToken?: string },
): Promise<ResolvePaymentResult> {
  const orderId =
    typeof razorpayOrderId === 'string' ? razorpayOrderId.trim() : '';

  if (!orderId) {
    throw new OrderValidationError('Missing razorpayOrderId');
  }

  const intent = await getPaymentIntent(orderId);

  if (!intent || intent.uid !== uid) {
    throw new OrderValidationError(
      'Cannot resolve this payment: the checkout session could not be found',
    );
  }

  if (intent.status !== 'pending') {
    return intent.status === 'fulfilled'
      ? { paid: true, orderId }
      : { paid: false };
  }

  const payments = await fetchRazorpayOrderPayments(orderId);
  const payment = selectCaptureablePayment(payments);

  if (!payment) {
    console.warn(
      `[orderService] No captured or authorized Razorpay payment for ` +
        `${orderId}; resolving as not paid`,
    );
    return { paid: false };
  }

  const paymentId = typeof payment.id === 'string' ? payment.id : '';
  if (!paymentId) {
    console.warn(
      `[orderService] Razorpay payment without an id for order ${orderId}; ` +
        'resolving as not paid',
    );
    return { paid: false };
  }

  if (payment.status === 'authorized') {
    const captured = await captureRazorpayPayment(
      paymentId,
      intent.amountPaise,
    );
    if (!captured) {
      return { paid: false };
    }
  }

  await createOrderForPaidIntent({
    intent,
    razorpayPaymentId: paymentId,
    email: options?.email,
    fcmToken: options?.fcmToken,
  });

  return { paid: true, orderId };
}

export async function listOrders(uid: string): Promise<OrdersListResponse> {
  const orders = await listOrdersByUid(uid);

  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return { orders };
}

export async function listPendingOrders(): Promise<OrdersListResponse> {
  const orders = await listConfirmedOrdersNewestFirst();

  return { orders };
}

export async function listCompletedOrders(): Promise<OrdersListResponse> {
  const orders = await listDoneOrdersDescending();

  return { orders: orders.filter((order) => orderWithinRetention(order)) };
}

export type OrderDoneResult =
  | {
      kind: 'ok';
      order: OrderDocument;
    }
  | {
      kind: 'not-found';
    }
  | {
      kind: 'conflict';
    };

/**
 * Completes exactly one order.
 *
 * The body must be exactly:
 *
 * {
 *   status: 'Done'
 * }
 *
 * Outcomes:
 * - ok         -> order successfully transitioned to Done
 * - not-found  -> order does not exist
 * - conflict   -> order was already Done
 */
export async function markOrderDone(
  orderId: string,
  rawBody: unknown,
): Promise<OrderDoneResult> {
  const body = rawBody as
    | {
        status?: unknown;
      }
    | null
    | undefined;

  if (
    body === null ||
    typeof body !== 'object' ||
    Object.keys(body).length !== 1 ||
    body.status !== 'Done'
  ) {
    throw new OrderValidationError('body must be {"status":"Done"}');
  }

  const outcome = await transitionOrderToDone(orderId);

  if (outcome === 'missing') {
    return {
      kind: 'not-found',
    };
  }

  if (outcome === 'already-done') {
    return {
      kind: 'conflict',
    };
  }

  const found = await findOrderByOrderId(orderId);

  if (!found) {
    /*
     * Vanished between the transaction and re-read.
     * Treat as completed because the transition already succeeded.
     */
    return {
      kind: 'ok',
      order: {
        orderId,
        status: 'Done',
      } as OrderDocument,
    };
  }

  /*
   * Only the first successful transition triggers a completion
   * notification.
   *
   * Repeat attempts resolve to already-done/conflict above and therefore
   * do not send duplicate notifications.
   *
   * Notification failures are swallowed so they never fail the request
   * or roll back the order.
   */
  try {
    emitOrdersChange({ uid: found.data.uid });
    await sendOrderCompletedNotification(found.data);
  } catch (err) {
    console.error('[Order] Error triggering completion notification:', err);
  }

  return {
    kind: 'ok',
    order: found.data,
  };
}
