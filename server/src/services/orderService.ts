import { createHmac } from 'node:crypto';

import { Timestamp } from 'firebase-admin/firestore';
import { getCanteenFirestore } from '../config/firebase';
import { getRazorpayKeySecret, refundFeatureEnabled } from '../config/env';
import {
  claimPaymentIntentAndCreateOrder,
  getPaymentIntent,
} from '../models/paymentIntentModel';
import {
  findOrderByOrderId,
  listCancelledOrdersDescending,
  listDoneOrdersDescending,
  listKitchenOrdersNewestFirst,
  listOrdersByUid,
  listOrdersForAutoCancel,
  orderWithinRetention,
  transitionOrderToAccepted,
  transitionOrderToCancelled,
  transitionOrderToDone,
} from '../models/orderModel';
import { normalizeIndianPhone } from '../utils/phone';
import { timingSafeEquals } from '../utils/timingSafeEquals';
import { logger } from '../utils/logger';
import type { ConfirmPaymentRequest, PaymentIntent } from '../types/payments';
import {
  AUTO_CANCEL_DELAY_MS,
  CHEF_ORDER_REMINDER_DELAY_MS,
  type OrderCancelledBy,
  type OrderDocument,
  type OrderLineItem,
  type OrderResponse,
  type OrderCounts,
  type OrdersListResponse,
  type OrderSummaryResponse,
} from '../types/order';
import type { UserDocument } from '../types/user';
import {
  sendNewOrderToChefs,
  sendOrderAcceptedNotification,
  sendOrderCancelledNotification,
  sendOrderCompletedNotification,
  sendOrderPlacedUserNotification,
} from './notificationService';
import { emitOrdersChange } from './ordersEvents';
import {
  RAZORPAY_ORDERS_URL,
  RAZORPAY_PAYMENTS_URL,
  razorpayAuthHeader,
} from './razorpayClient';
import type { RazorpayOrderPayment } from './razorpayClient';
import { requestRefundForOrder } from './refundService';

export class OrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderValidationError';
  }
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
      logger.warn(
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
    logger.warn(
      `[orderService] Razorpay payments fetch unreachable for order ` +
        `${razorpayOrderId}:`,
      err,
    );
    return [];
  }
}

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
      logger.warn(
        `[orderService] Razorpay capture HTTP ${response.status} ` +
          `for payment ${paymentId}`,
      );
      return false;
    }

    const payload = (await response.json()) as { status?: unknown };
    const captured = payload.status === 'captured';
    logger.info(
      `[orderService] Razorpay capture ${paymentId}: ` +
        `status=${payload.status}`,
    );
    return captured;
  } catch (err) {
    logger.warn(
      `[orderService] Razorpay capture unreachable for payment ` +
        `${paymentId}:`,
      err,
    );
    return false;
  }
}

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
    logger.error(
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
  const auth = await razorpayAuthHeader();
  if (!auth) {
    return;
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
        `[orderService] Razorpay verification HTTP ${response.status} ` +
          `for ${razorpayPaymentId}; proceeding on signature authority`,
      );

      return;
    }

    const payload = (await response.json()) as {
      status?: unknown;
    };

    if (payload.status !== 'captured') {
      logger.warn(
        `[orderService] Payment ${razorpayPaymentId} reports status ` +
          `${JSON.stringify(payload.status)}; proceeding on signature authority`,
      );
    }
  } catch (err) {
    logger.warn(
      `[orderService] Razorpay verification unreachable for ` +
        `${razorpayPaymentId}; proceeding on signature authority`,
      err,
    );
  }
}

export async function createOrderForPaidIntent(input: {
  intent: PaymentIntent;
  razorpayPaymentId: string;
  email?: string;
  customerName?: string;
  customerPhone?: string;
  fcmToken?: string;
  notifyUser?: boolean;
}): Promise<{
  order: OrderDocument;
  created: boolean;
}> {
  const { intent, razorpayPaymentId, email } = input;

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

  const customerPhone = normalizeIndianPhone(
    typeof input.customerPhone === 'string' ? input.customerPhone.trim() : '',
  );

  const now = new Date();
  const buildOrder = (orderId: string): OrderDocument => ({
    orderId,
    uid: intent.uid,

    ...(userProfile.userName ? { userName: userProfile.userName } : {}),

    ...(userProfile.userPhone ? { userPhone: userProfile.userPhone } : {}),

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
    createdAt: now.toISOString(),
    autoCancelAt: Timestamp.fromDate(
      new Date(now.getTime() + AUTO_CANCEL_DELAY_MS),
    ),
    items,
    amountPaise,
    currency: 'INR',
    ...(intent.cookingRequest ? { cookingRequest: intent.cookingRequest } : {}),
    razorpayOrderId: intent.razorpayOrderId,
    razorpayPaymentId,
  });

  const claim = await claimPaymentIntentAndCreateOrder(
    intent.razorpayOrderId,
    razorpayPaymentId,
    buildOrder,
  );

  const created = claim.kind === 'created';

  if (created) {
    try {
      const { enqueueAutoCancelTask, enqueueChefOrderReminderTask } =
        await import('./orderTasks.js');
      enqueueAutoCancelTask(
        claim.order.orderId,
        now.getTime() + AUTO_CANCEL_DELAY_MS,
      ).catch((err: unknown) => {
        logger.error('[Order] Failed to enqueue auto-cancel task:', err);
      });
      enqueueChefOrderReminderTask(
        claim.order.orderId,
        now.getTime() + CHEF_ORDER_REMINDER_DELAY_MS,
      ).catch((err: unknown) => {
        logger.error('[Order] Failed to enqueue chef reminder task:', err);
      });
    } catch (err: unknown) {
      logger.error('[Order] Failed to load orderTasks module:', err);
    }
    emitOrdersChange({ uid: intent.uid });
  }

  if (created || input.notifyUser) {
    try {
      const userDoc = await getCanteenFirestore()
        .collection('users')
        .doc(intent.uid)
        .get();

      if (userDoc.exists) {
        const user = userDoc.data() as UserDocument;

        if (created) {
          await sendNewOrderToChefs(claim.order, user);
        }

        if (input.notifyUser && !claim.order.userNotifiedAt) {
          await sendOrderPlacedUserNotification(
            claim.order,
            typeof input.fcmToken === 'string' ? input.fcmToken : undefined,
          );
          if (claim.orderDocId) {
            await getCanteenFirestore()
              .collection('orders')
              .doc(claim.orderDocId)
              .update({ userNotifiedAt: new Date().toISOString() });
          }
        }
      } else {
        logger.warn(
          `[Order] User doc not found for uid ${intent.uid}, ` +
            `skipping notification`,
        );
      }
    } catch (err) {
      logger.error('[Order] Error triggering notification:', err);
    }
  }

  return {
    order: claim.order,
    created,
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

  if (!timingSafeEquals(expectedSignature, razorpaySignature)) {
    throw new OrderValidationError('Invalid payment signature');
  }

  const intent = await getPaymentIntent(razorpayOrderId);

  if (!intent) {
    throw new OrderValidationError(
      'Cannot confirm this payment: the checkout session could not be found',
    );
  }

  if (intent.uid !== uid) {
    throw new OrderValidationError(
      'Cannot confirm this payment: checkout session belongs to another user',
    );
  }

  await verifyPaymentSoft(razorpayPaymentId);

  const { order } = await createOrderForPaidIntent({
    intent,
    razorpayPaymentId,
    email,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    fcmToken: body.fcmToken,
    notifyUser: true,
  });

  return { order };
}

export type ResolvePaymentResult =
  { paid: true; orderId: string } | { paid: false };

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
    if (intent.status === 'fulfilled') {
      await createOrderForPaidIntent({
        intent,
        razorpayPaymentId:
          typeof intent.razorpayPaymentId === 'string'
            ? intent.razorpayPaymentId
            : '',
        notifyUser: true,
      }).catch(() => undefined);
      return { paid: true, orderId };
    }
    return { paid: false };
  }

  const payments = await fetchRazorpayOrderPayments(orderId);
  const payment = selectCaptureablePayment(payments);

  if (!payment) {
    logger.warn(
      `[orderService] No captured or authorized Razorpay payment for ` +
        `${orderId}; resolving as not paid`,
    );
    return { paid: false };
  }

  const paymentId = typeof payment.id === 'string' ? payment.id : '';
  if (!paymentId) {
    logger.warn(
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
    notifyUser: true,
  });

  return { paid: true, orderId };
}

function toOrderSummary(order: OrderDocument): OrderSummaryResponse {
  return {
    orderId: order.orderId,
    uid: order.uid,
    userName: order.userName,
    userPhone: order.userPhone,
    status: order.status,
    createdAt: order.createdAt,
    completedAt: order.completedAt,
    cancelledAt: order.cancelledAt,
    items: order.items,
    amountPaise: order.amountPaise,
    currency: order.currency,
  };
}

export interface OrderListOptions {
  view?: 'ongoing' | 'delivered';
  page?: number;
  limit?: number;
}

function matchesOrderView(
  order: OrderDocument,
  view: 'ongoing' | 'delivered',
): boolean {
  if (view === 'delivered') {
    return order.status === 'Done' && orderWithinRetention(order);
  }
  if (order.status === 'Confirmed') {
    return true;
  }
  if (!refundFeatureEnabled()) {
    return false;
  }
  return order.status === 'Accepted' || order.status === 'Cancelled';
}

function applyPagination<T>(items: T[], options?: OrderListOptions): T[] {
  if (options?.limit === undefined && options?.page === undefined) {
    return items;
  }
  const limit = options.limit ?? items.length;
  const page = options.page ?? 1;
  if (limit <= 0 || page < 1) {
    return items;
  }
  return items.slice((page - 1) * limit, page * limit);
}

export async function listOrders(
  uid: string,
  options?: OrderListOptions,
): Promise<OrdersListResponse> {
  const orders = await listOrdersByUid(uid);

  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const view = options?.view;
  if (view === undefined) {
    return {
      orders: applyPagination(orders, options).map(toOrderSummary),
    };
  }

  const counts: OrderCounts = { ongoing: 0, delivered: 0 };
  const matched: OrderDocument[] = [];
  for (const order of orders) {
    if (matchesOrderView(order, 'ongoing')) {
      counts.ongoing += 1;
    }
    if (matchesOrderView(order, 'delivered')) {
      counts.delivered += 1;
    }
    if (matchesOrderView(order, view)) {
      matched.push(order);
    }
  }

  return {
    orders: applyPagination(matched, options).map(toOrderSummary),
    counts,
  };
}

export async function listPendingOrders(): Promise<OrdersListResponse> {
  const orders = await listKitchenOrdersNewestFirst();

  return { orders: orders.map(toOrderSummary) };
}

export async function listCompletedOrders(): Promise<OrdersListResponse> {
  const orders = await listDoneOrdersDescending();

  return {
    orders: orders
      .filter((order) => orderWithinRetention(order))
      .map(toOrderSummary),
  };
}

export async function listCancelledOrders(): Promise<OrdersListResponse> {
  const orders = await listCancelledOrdersDescending();

  return { orders: orders.map(toOrderSummary) };
}

export type OrderStatusUpdateResult =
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

function requestedStatus(rawBody: unknown): 'Accepted' | 'Done' | null {
  const body = rawBody as { status?: unknown } | null | undefined;

  if (
    body === null ||
    typeof body !== 'object' ||
    Object.keys(body).length !== 1
  ) {
    return null;
  }

  if (body.status === 'Accepted' || body.status === 'Done') {
    return body.status;
  }
  return null;
}

export async function updateOrderStatus(
  orderId: string,
  rawBody: unknown,
): Promise<OrderStatusUpdateResult> {
  const status = requestedStatus(rawBody);

  if (status === null) {
    throw new OrderValidationError(
      'body must be {"status":"Accepted"} or {"status":"Done"}',
    );
  }

  if (status === 'Done') {
    const done = await markOrderDone(orderId);
    if (done.kind === 'ok' && done.order) {
      return { kind: 'ok', order: done.order };
    }
    return { kind: done.kind === 'ok' ? 'not-found' : done.kind };
  }

  const outcome = await transitionOrderToAccepted(orderId);
  if (outcome === 'missing') {
    return { kind: 'not-found' };
  }
  if (outcome === 'conflict') {
    return { kind: 'conflict' };
  }

  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return {
      kind: 'ok',
      order: {
        orderId,
        status: 'Accepted',
      } as OrderDocument,
    };
  }

  try {
    emitOrdersChange({ uid: found.data.uid });
    await sendOrderAcceptedNotification(found.data);
  } catch (err) {
    logger.error('[Order] Error triggering accept notification:', err);
  }

  return { kind: 'ok', order: found.data };
}

async function markOrderDone(orderId: string): Promise<{
  kind: 'ok' | 'not-found' | 'conflict';
  order?: OrderDocument;
}> {
  const outcome = await transitionOrderToDone(orderId);

  if (outcome === 'missing') {
    return { kind: 'not-found' };
  }

  if (outcome === 'already-done' || outcome === 'conflict') {
    return { kind: 'conflict' };
  }

  const found = await findOrderByOrderId(orderId);

  if (!found) {
    return {
      kind: 'ok',
      order: {
        orderId,
        status: 'Done',
      } as OrderDocument,
    };
  }

  try {
    emitOrdersChange({ uid: found.data.uid });
    await sendOrderCompletedNotification(found.data);
  } catch (err) {
    logger.error('[Order] Error triggering completion notification:', err);
  }

  return { kind: 'ok', order: found.data };
}

export type OrderCancelResult =
  | {
      kind: 'ok';
      order: OrderDocument;
    }
  | {
      kind: 'not-found';
    }
  | {
      kind: 'forbidden';
    }
  | {
      kind: 'conflict';
    }
  | {
      kind: 'unrefundable';
    };

export async function cancelOrder(
  orderId: string,
  callerUid: string,
  isChef: boolean,
): Promise<OrderCancelResult> {
  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return { kind: 'not-found' };
  }

  const order = found.data;
  if (!isChef && order.uid !== callerUid) {
    return { kind: 'forbidden' };
  }

  if (order.status === 'Cancelled') {
    return { kind: 'conflict' };
  }
  if (order.status !== 'Confirmed') {
    return { kind: 'conflict' };
  }

  if (!order.razorpayPaymentId) {
    return { kind: 'unrefundable' };
  }

  const cancelledBy: OrderCancelledBy = isChef ? 'chef' : 'user';
  const outcome = await transitionOrderToCancelled(orderId, cancelledBy);

  if (outcome === 'missing') {
    return { kind: 'not-found' };
  }
  if (outcome === 'already-cancelled' || outcome === 'conflict') {
    return { kind: 'conflict' };
  }

  try {
    emitOrdersChange({ uid: order.uid });
  } catch (err) {
    logger.error('[Order] Error emitting cancel change:', err);
  }

  try {
    await sendOrderCancelledNotification({
      ...order,
      status: 'Cancelled',
      cancelledAt: new Date().toISOString(),
      cancelledBy,
    });
  } catch (err) {
    logger.error('[Order] Error triggering cancellation notification:', err);
  }

  try {
    await requestRefundForOrder(orderId);
  } catch (err) {
    logger.error(
      `[Order] Refund request threw for ${orderId}; it stays queued:`,
      err,
    );
  }

  const cancelled = await findOrderByOrderId(orderId);
  return {
    kind: 'ok',
    order: cancelled?.data ?? { ...order, status: 'Cancelled' },
  };
}

export async function autoCancelUnacceptedOrders(): Promise<number> {
  const candidates = await listOrdersForAutoCancel();
  let cancelled = 0;
  for (const candidate of candidates) {
    const outcome = await transitionOrderToCancelled(
      candidate.data.orderId,
      'system',
    );
    if (outcome === 'updated') {
      cancelled += 1;
      try {
        await requestRefundForOrder(candidate.data.orderId);
      } catch (err) {
        logger.error(
          `[Order] Auto-cancel refund failed for ${candidate.data.orderId}:`,
          err,
        );
      }
      try {
        emitOrdersChange({ uid: candidate.data.uid });
      } catch (err) {
        logger.error(
          `[Order] Auto-cancel emit failed for ${candidate.data.orderId}:`,
          err,
        );
      }
    }
  }
  return cancelled;
}
