import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

import { getCanteenFirestore } from '../config/firebase';
import { getRazorpayKeySecret } from '../config/env';
import { getCart } from '../models/cartModel';
import { getMenuItem } from '../models/menuModel';
import { normalizeIndianPhone } from '../utils/phone';
import {
  createOrder,
  findOrderByOrderId,
  listConfirmedOrdersNewestFirst,
  listDoneOrdersDescending,
  listOrdersByUid,
  orderIdExists,
  transitionOrderToDone,
} from '../models/orderModel';
import type { ConfirmPaymentRequest } from '../types/payments';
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

export class OrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderValidationError';
  }
}

const MAX_ORDER_ID_ATTEMPTS = 5;

function signaturesMatch(expected: string, provided: string): boolean {
  const expectedBytes = Buffer.from(expected, 'utf8');
  const providedBytes = Buffer.from(provided, 'utf8');
  if (expectedBytes.length !== providedBytes.length) {
    return false;
  }
  return timingSafeEqual(expectedBytes, providedBytes);
}

async function mintOrderId(): Promise<string> {
  for (let attempt = 0; attempt < MAX_ORDER_ID_ATTEMPTS; attempt += 1) {
    const candidate = `ORD-${randomInt(1000, 10000)}`;
    if (!(await orderIdExists(candidate))) {
      return candidate;
    }
  }
  throw new Error('Unable to allocate a unique order reference');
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

  // If the profile document is missing/empty we still want a resolvable link
  // on the order so an authenticated member never shows as "Unknown member".
  // Fall back to the verified token's email local-part, which is always
  // available for an authenticated caller.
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

  const secret = getRazorpayKeySecret();
  const expectedSignature = createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  if (!signaturesMatch(expectedSignature, razorpaySignature)) {
    throw new OrderValidationError('Invalid payment signature');
  }

  const cart = await getCart(uid);
  const rawItems = cart?.items ?? [];

  if (rawItems.length === 0) {
    throw new OrderValidationError(
      'Cannot place an order without items in the cart',
    );
  }

  const validatedItems: OrderLineItem[] = [];
  for (const entry of rawItems) {
    const menuItem = await getMenuItem(entry.itemId);

    if (!menuItem) {
      throw new OrderValidationError(
        `Item "${entry.name}" is no longer available`,
      );
    }

    if (!menuItem.available) {
      throw new OrderValidationError(
        `Item "${menuItem.name}" is currently unavailable`,
      );
    }

    const minQty = menuItem.minQuantity ?? 1;
    if (entry.qty < minQty) {
      throw new OrderValidationError(
        `Item "${menuItem.name}" requires a minimum of ${minQty} units (you have ${entry.qty})`,
      );
    }

    // Use the price the customer was actually charged at checkout (captured in
    // the server cart by createCheckoutSession), not a fresh menu read, so the
    // order amount always matches the Razorpay payment. A menu price change
    // between checkout and confirmation must never produce a wrong-total order.
    if (entry.unitPrice !== menuItem.price) {
      console.warn(
        `[orderService] Price for "${menuItem.name}" changed since checkout ` +
          `(charged ₹${entry.unitPrice} vs menu ₹${menuItem.price}); ` +
          `order will use the charged price`,
      );
    }

    validatedItems.push({
      itemId: entry.itemId,
      name: menuItem.name,
      unitPriceRupees: entry.unitPrice,
      quantity: entry.qty,
      lineAmountPaise: Math.round(entry.unitPrice * 100) * entry.qty,
    });
  }

  const items = validatedItems;

  const amountPaise = items.reduce(
    (sum, line) => sum + line.lineAmountPaise,
    0,
  );

  const userProfile = await getUserProfileForOrder(uid, email);

  const customerName =
    typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const customerPhone =
    typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';

  const order: OrderDocument = {
    orderId: await mintOrderId(),
    uid,
    ...(userProfile.userName ? { userName: userProfile.userName } : {}),
    ...(userProfile.userPhone ? { userPhone: userProfile.userPhone } : {}),
    // Fall back to the caller-provided snapshot when the server-side profile
    // lookup found nothing, so an authenticated member's order is never left
    // without a resolvable name/phone in Firestore.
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
  };

  await createOrder(order);

  // Trigger the notification BEFORE the HTTP response is returned. Firebase
  // Cloud Functions terminates a request as soon as the response is sent, so a
  // fire-and-forget promise (with its 1-4s retry backoff) may never complete
  // and no notification would be delivered. Awaited here, notification
  // failures are swallowed so they never fail or roll back the order (FR-008).
  try {
    const userDoc = await getCanteenFirestore()
      .collection('users')
      .doc(uid)
      .get();
    if (userDoc.exists) {
      const user = userDoc.data() as UserDocument;
      const orderingDeviceToken =
        typeof body.fcmToken === 'string' ? body.fcmToken : undefined;
      await sendOrderPlacedNotification(order, user, orderingDeviceToken);
    }
  } catch (err) {
    console.error('[Order] Error triggering notification:', err);
  }

  return { order };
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
  return { orders };
}

export type OrderDoneResult =
  | { kind: 'ok'; order: OrderDocument }
  | { kind: 'not-found' }
  | { kind: 'conflict' };

/**
 * Completes exactly one order (spec 009 US2). The body must be exactly
 * `{ status: 'Done' }`; outcome unions map 1:1 onto the HTTP contract.
 */
export async function markOrderDone(
  orderId: string,
  rawBody: unknown,
): Promise<OrderDoneResult> {
  const body = rawBody as { status?: unknown } | null | undefined;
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
    return { kind: 'not-found' };
  }
  if (outcome === 'already-done') {
    return { kind: 'conflict' };
  }

  const found = await findOrderByOrderId(orderId);
  if (!found) {
    // Vanished between the transaction and re-read; treat as completed.
    return { kind: 'ok', order: { orderId, status: 'Done' } as OrderDocument };
  }

  // Only the first successful transition ('updated') triggers a completion
  // notification. Repeat attempts resolve to 'already-done'/'conflict' above
  // and send nothing, so duplicate notifications are prevented. Failures are
  // swallowed so they never fail the request or roll back the order.
  try {
    await sendOrderCompletedNotification(found.data);
  } catch (err) {
    console.error('[Order] Error triggering completion notification:', err);
  }

  return { kind: 'ok', order: found.data };
}
