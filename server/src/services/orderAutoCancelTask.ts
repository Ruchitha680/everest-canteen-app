import type { Timestamp } from 'firebase-admin/firestore';
import { OAuth2Client } from 'google-auth-library';
import {
  claimChefOrderReminder,
  findOrderByOrderId,
  transitionOrderToCancelled,
} from '../models/orderModel';
import { emitOrdersChange } from './ordersEvents';
import { requestRefundForOrder } from './refundService';
import {
  sendOrderAcceptanceReminderToChefs,
  sendOrderAutoCancelledNotification,
} from './notificationService';
import { logger } from '../utils/logger';
import {
  AUTO_CANCEL_DELAY_MS,
  CHEF_ORDER_REMINDER_DELAY_MS,
} from '../types/order';

export interface AutoCancelTaskPayload {
  orderId: string;
}

function isValidPayload(payload: unknown): payload is AutoCancelTaskPayload {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'orderId' in payload &&
    typeof (payload as { orderId: unknown }).orderId === 'string' &&
    (payload as { orderId: string }).orderId.trim().length > 0
  );
}

function toDeadlineMs(value: Date | Timestamp | string): number {
  if (value instanceof Date) {
    return value.getTime();
  }
  if (typeof value === 'string') {
    return Date.parse(value);
  }
  if (typeof value.toMillis === 'function') {
    return value.toMillis();
  }
  return Number.NaN;
}

export async function handleAutoCancelTask(payload: unknown): Promise<void> {
  if (!isValidPayload(payload)) {
    logger.warn('[OrderAutoCancelTask] Invalid payload received');
    return;
  }

  const orderId = payload.orderId.trim();

  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return;
  }

  const order = found.data;
  if (order.status !== 'Confirmed') {
    return;
  }

  if (order.autoCancelAt) {
    const deadline = toDeadlineMs(order.autoCancelAt);
    if (!Number.isNaN(deadline) && Date.now() < deadline) {
      return;
    }
  } else if (Date.now() < Date.parse(order.createdAt) + AUTO_CANCEL_DELAY_MS) {
    return;
  }

  const outcome = await transitionOrderToCancelled(orderId, 'system');
  if (outcome !== 'updated') {
    return;
  }

  await sendOrderAutoCancelledNotification({
    ...order,
    status: 'Cancelled',
    cancelledAt: new Date().toISOString(),
    cancelledBy: 'system',
  });

  try {
    await requestRefundForOrder(orderId);
  } catch (err) {
    logger.error(`[OrderAutoCancelTask] Refund failed for ${orderId}:`, err);
  }

  try {
    emitOrdersChange({ uid: order.uid });
  } catch (err) {
    logger.error(`[OrderAutoCancelTask] Emit failed for ${orderId}:`, err);
  }
}

export async function handleChefOrderReminderTask(
  payload: unknown,
): Promise<void> {
  if (!isValidPayload(payload)) {
    logger.warn('[OrderAutoCancelTask] Invalid chef reminder payload received');
    return;
  }

  const orderId = payload.orderId.trim();
  const found = await findOrderByOrderId(orderId);
  if (!found || found.data.status !== 'Confirmed') {
    return;
  }

  const createdAt = Date.parse(found.data.createdAt);
  if (
    Number.isNaN(createdAt) ||
    Date.now() < createdAt + CHEF_ORDER_REMINDER_DELAY_MS
  ) {
    return;
  }

  const claim = await claimChefOrderReminder(orderId);
  if (claim !== 'claimed') {
    return;
  }

  await sendOrderAcceptanceReminderToChefs(found.data);
}

export async function verifyTaskToken(
  authorization: string | undefined,
): Promise<boolean> {
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice(7).trim()
    : '';
  if (!token) {
    return false;
  }

  const expectedEmail = process.env.CLOUD_TASKS_SERVICE_ACCOUNT?.trim();
  const expectedAudience = process.env.AUTO_CANCEL_TASK_URL?.trim();
  if (!expectedEmail || !expectedAudience) {
    logger.error(
      '[OrderAutoCancelTask] Missing CLOUD_TASKS_SERVICE_ACCOUNT or AUTO_CANCEL_TASK_URL; rejecting request',
    );
    return false;
  }

  try {
    const ticket = await new OAuth2Client().verifyIdToken({
      idToken: token,
      audience: expectedAudience,
    });
    const payload = ticket.getPayload();
    return payload?.email === expectedEmail;
  } catch (err) {
    logger.warn('[OrderAutoCancelTask] Invalid task token:', err);
    return false;
  }
}
