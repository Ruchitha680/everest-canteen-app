import { getAuth } from 'firebase-admin/auth';
import type { Timestamp } from 'firebase-admin/firestore';
import { ensureFirebaseAdminApp } from '../config/firebase';
import {
  findOrderByOrderId,
  transitionOrderToCancelled,
} from '../models/orderModel';
import { emitOrdersChange } from './ordersEvents';
import { requestRefundForOrder } from './refundService';
import { logger } from '../utils/logger';
import { AUTO_CANCEL_DELAY_MS } from '../types/order';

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

export function verifyTaskToken(authorization?: string): boolean {
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice(7).trim()
    : '';
  if (!token) {
    return false;
  }

  try {
    getAuth(ensureFirebaseAdminApp())
      .verifyIdToken(token, true)
      .then(() => undefined)
      .catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}
