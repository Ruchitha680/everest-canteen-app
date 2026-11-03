import { getCanteenFirestore } from '../config/firebase';
import {
  CANCELLED_ORDER_REFUND_TTL_DAYS,
  MAX_ORDER_ID_ATTEMPTS,
  MAX_REFUND_ERROR_LENGTH,
  MS_PER_DAY,
  MS_PER_HOUR,
  ORDER_ID_MAX_EXCLUSIVE,
  ORDER_ID_MIN,
  ORDER_TTL_HOURS,
} from '../config/constants';
import { Timestamp } from 'firebase-admin/firestore';
import { randomInt } from 'node:crypto';
 
import type {
  OrderCancelledBy,
  OrderDocument,
  RefundStatus,
} from '../types/order';
import { ONGOING_ORDER_STATUSES } from '../types/order';
 
export { CANCELLED_ORDER_REFUND_TTL_DAYS, ORDER_TTL_HOURS };
 
export function cancelledOrderRefundExpireAt(processedAt: Date): Timestamp {
  return Timestamp.fromDate(
    new Date(
      processedAt.getTime() + CANCELLED_ORDER_REFUND_TTL_DAYS * MS_PER_DAY,
    ),
  );
}
 
export async function mintOrderId(): Promise<string> {
  for (let attempt = 0; attempt < MAX_ORDER_ID_ATTEMPTS; attempt += 1) {
    const candidate = `ORD-${randomInt(ORDER_ID_MIN, ORDER_ID_MAX_EXCLUSIVE)}`;
    if (!(await orderIdExists(candidate))) {
      return candidate;
    }
  }
  throw new Error('Unable to allocate a unique order reference');
}
 
export function orderExpireAt(completedAt: Date): Timestamp {
  return Timestamp.fromDate(
    new Date(completedAt.getTime() + ORDER_TTL_HOURS * MS_PER_HOUR),
  );
}
 
function byNewestFirst(a: OrderDocument, b: OrderDocument): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? 1 : -1;
  }
  return a.orderId < b.orderId ? 1 : a.orderId > b.orderId ? -1 : 0;
}
 
function toMatchingOrders(
  docs: Array<{ data: () => unknown }>,
  keep: (order: OrderDocument) => boolean,
): OrderDocument[] {
  return docs
    .map((entry) => entry.data() as OrderDocument)
    .filter(keep)
    .sort(byNewestFirst);
}
 
export function orderWithinRetention(
  order: Pick<OrderDocument, 'status' | 'completedAt'>,
  now: Date = new Date(),
): boolean {
  if (order.status !== 'Done' || order.completedAt === undefined) {
    return true;
  }
  const completedMs = Date.parse(order.completedAt);
  if (Number.isNaN(completedMs)) {
    return true;
  }
  return now.getTime() - completedMs < ORDER_TTL_HOURS * MS_PER_HOUR;
}
 
export interface DoneOrderToPurge {
  id: string;
  uid: string;
}
 
export async function listDoneOrdersPastRetention(
  now: Date = new Date(),
): Promise<DoneOrderToPurge[]> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', '==', 'Done')
    .get();
  const entries: DoneOrderToPurge[] = [];
  for (const entry of snapshot.docs) {
    const data = entry.data() as OrderDocument;
    if (!orderWithinRetention(data, now)) {
      entries.push({ id: entry.id, uid: data.uid });
    }
  }
  return entries;
}
 
export async function deleteOrderById(id: string): Promise<void> {
  const db = getCanteenFirestore();
  await db.collection('orders').doc(id).delete();
}
 
export async function orderIdExists(orderId: string): Promise<boolean> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('orderId', '==', orderId)
    .limit(1)
    .get();
  return !snapshot.empty;
}
 
export interface FoundOrder {
  id: string;
  data: OrderDocument;
}
 
export async function findOrderByOrderId(
  orderId: string,
): Promise<FoundOrder | null> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('orderId', '==', orderId)
    .limit(1)
    .get();
  if (snapshot.empty) {
    return null;
  }
  const entry = snapshot.docs[0];
  if (!entry) {
    return null;
  }
  return { id: entry.id, data: entry.data() as OrderDocument };
}
 
export async function listOrdersByUid(uid: string): Promise<OrderDocument[]> {
  const db = getCanteenFirestore();
  const snapshot = await db.collection('orders').where('uid', '==', uid).get();
  return snapshot.docs.map((entry) => entry.data() as OrderDocument);
}
 
export async function hasOngoingOrders(uid: string): Promise<boolean> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('uid', '==', uid)
    .where('status', 'in', [...ONGOING_ORDER_STATUSES])
    .limit(1)
    .get();
  return !snapshot.empty;
}
 
export async function listKitchenOrdersNewestFirst(): Promise<OrderDocument[]> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', 'in', [...ONGOING_ORDER_STATUSES])
    .get();
  return toMatchingOrders(snapshot.docs, (order) =>
    ONGOING_ORDER_STATUSES.includes(order.status),
  );
}
 
const REFUNDABLE_STATUSES: RefundStatus[] = ['pending', 'failed'];
 
export async function listOrdersAwaitingRefund(
  maxAttempts: number,
): Promise<OrderDocument[]> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', '==', 'Cancelled')
    .where('refundStatus', 'in', REFUNDABLE_STATUSES)
    .get();
  return toMatchingOrders(
    snapshot.docs,
    (order) =>
      order.status === 'Cancelled' &&
      order.refundStatus !== undefined &&
      REFUNDABLE_STATUSES.includes(order.refundStatus) &&
      (order.refundAttempts ?? 0) < maxAttempts,
  );
}
 
export async function listProcessedRefundsMissingBankReference(): Promise<
  OrderDocument[]
> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', '==', 'Cancelled')
    .where('refundStatus', '==', 'processed')
    .get();
  return toMatchingOrders(snapshot.docs, (order) =>
    Boolean(
      order.status === 'Cancelled' &&
      order.refundStatus === 'processed' &&
      order.razorpayPaymentId &&
      !order.refundBankReferenceNumber,
    ),
  );
}
 
export async function listOrdersForAutoCancel(
  now: Date = new Date(),
): Promise<FoundOrder[]> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', '==', 'Confirmed')
    .where('autoCancelAt', '<=', Timestamp.fromDate(now))
    .get();
  return snapshot.docs.map((entry) => ({
    id: entry.id,
    data: entry.data() as OrderDocument,
  }));
}
 
export async function listDoneOrdersDescending(): Promise<OrderDocument[]> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', '==', 'Done')
    .get();
  return toMatchingOrders(snapshot.docs, (order) => order.status === 'Done');
}
 
export type OrderDoneOutcome =
  'updated' | 'missing' | 'already-done' | 'conflict';
 
async function runOrderTransition(
  orderId: string,
  decide: (current: OrderDocument) => {
    outcome: string;
    patch?: Record<string, unknown>;
  },
): Promise<string> {
  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return 'missing';
  }
 
  const db = getCanteenFirestore();
  return db.runTransaction(async (tx) => {
    const ref = db.collection('orders').doc(found.id);
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) {
      return 'missing';
    }
    const current = snapshot.data() as OrderDocument | undefined;
    if (!current || current.orderId !== orderId) {
      return 'missing';
    }
    const { outcome, patch } = decide(current);
    if (!patch) {
      return outcome;
    }
    tx.update(ref, patch);
    return outcome;
  });
}
 
export async function listCancelledOrdersDescending(): Promise<
  OrderDocument[]
> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', '==', 'Cancelled')
    .get();
  return snapshot.docs
    .map((entry) => entry.data() as OrderDocument)
    .filter((order) => order.status === 'Cancelled')
    .sort((a, b) => {
      if ((a.cancelledAt ?? a.createdAt) !== (b.cancelledAt ?? b.createdAt)) {
        return (a.cancelledAt ?? a.createdAt) < (b.cancelledAt ?? b.createdAt)
          ? 1
          : -1;
      }
      return a.orderId < b.orderId ? 1 : a.orderId > b.orderId ? -1 : 0;
    });
}
 
export async function transitionOrderToDone(
  orderId: string,
): Promise<OrderDoneOutcome> {
  return (await runOrderTransition(orderId, (current) => {
    if (current.status === 'Done') {
      return { outcome: 'already-done' };
    }
    if (current.status !== 'Accepted') {
      return { outcome: 'conflict' };
    }
    const completedAt = new Date();
    return {
      outcome: 'updated',
      patch: {
        status: 'Done',
        completedAt: completedAt.toISOString(),
        expireAt: orderExpireAt(completedAt),
      },
    };
  })) as OrderDoneOutcome;
}
 
export type OrderAcceptedOutcome = 'updated' | 'missing' | 'conflict';
 
export async function transitionOrderToAccepted(
  orderId: string,
): Promise<OrderAcceptedOutcome> {
  return (await runOrderTransition(orderId, (current) => {
    if (current.status !== 'Confirmed') {
      return { outcome: 'conflict' };
    }
    if (current.autoCancelAt) {
      const deadline =
        current.autoCancelAt instanceof Timestamp
          ? current.autoCancelAt.toMillis()
          : Date.parse(current.autoCancelAt as unknown as string);
      if (!Number.isNaN(deadline) && Date.now() > deadline) {
        return { outcome: 'conflict' };
      }
    }
    return {
      outcome: 'updated',
      patch: { status: 'Accepted' },
    };
  })) as OrderAcceptedOutcome;
}
 
export type OrderReminderClaimOutcome = 'claimed' | 'missing' | 'not-eligible';
 
export async function claimOrderPlacedNotification(
  orderId: string,
): Promise<OrderReminderClaimOutcome> {
  return (await runOrderTransition(orderId, (current) => {
    if (current.userNotifiedAt) {
      return { outcome: 'not-eligible' };
    }
    return {
      outcome: 'claimed',
      patch: { userNotifiedAt: new Date().toISOString() },
    };
  })) as OrderReminderClaimOutcome;
}
 
export async function claimChefOrderReminder(
  orderId: string,
): Promise<OrderReminderClaimOutcome> {
  return (await runOrderTransition(orderId, (current) => {
    if (current.status !== 'Confirmed' || current.chefReminderSentAt) {
      return { outcome: 'not-eligible' };
    }
    return {
      outcome: 'claimed',
      patch: { chefReminderSentAt: new Date().toISOString() },
    };
  })) as OrderReminderClaimOutcome;
}
 
export type OrderCancelledOutcome =
  'updated' | 'missing' | 'already-cancelled' | 'conflict';
 
export async function transitionOrderToCancelled(
  orderId: string,
  cancelledBy: OrderCancelledBy,
): Promise<OrderCancelledOutcome> {
  return (await runOrderTransition(orderId, (current) => {
    if (current.status === 'Cancelled') {
      return { outcome: 'already-cancelled' };
    }
    if (current.status !== 'Confirmed') {
      return { outcome: 'conflict' };
    }
    const cancelledAt = new Date().toISOString();
    return {
      outcome: 'updated',
      patch: {
        status: 'Cancelled',
        cancelledAt,
        cancelledBy,
        refundStatus: 'pending',
        refundAmountPaise: current.amountPaise,
        refundRequestedAt: cancelledAt,
        refundAttempts: 0,
      },
    };
  })) as OrderCancelledOutcome;
}
 
export async function markOrderRefundProcessed(
  orderId: string,
  refundId?: string,
  refundBankReferenceNumber?: string,
  refundStatus: 'pending' | 'processed' = 'processed',
): Promise<void> {
  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return;
  }
  const db = getCanteenFirestore();
  const processedAt = new Date();
  await db
    .collection('orders')
    .doc(found.id)
    .update({
      refundStatus,
      ...(refundStatus === 'processed'
        ? {
            refundProcessedAt: processedAt.toISOString(),
            ...(found.data.status === 'Cancelled'
              ? { expireAt: cancelledOrderRefundExpireAt(processedAt) }
              : {}),
          }
        : {}),
      ...(refundId ? { refundId } : {}),
      ...(refundBankReferenceNumber ? { refundBankReferenceNumber } : {}),
    });
}
 
export async function markOrderRefundBankReferenceNumber(
  orderId: string,
  refundBankReferenceNumber: string,
): Promise<void> {
  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return;
  }
  await getCanteenFirestore()
    .collection('orders')
    .doc(found.id)
    .update({ refundBankReferenceNumber });
}
 
export async function markOrderRefundFailed(
  orderId: string,
  error: string,
): Promise<void> {
  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return;
  }
  const db = getCanteenFirestore();
  await db
    .collection('orders')
    .doc(found.id)
    .update({
      refundStatus: 'failed',
      refundLastError: error.slice(0, MAX_REFUND_ERROR_LENGTH),
    });
}
 
export async function markOrderRefundSkipped(orderId: string): Promise<void> {
  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return;
  }
  const db = getCanteenFirestore();
  await db.collection('orders').doc(found.id).update({
    refundStatus: 'skipped',
  });
}
 
export async function markOrderRefundByPaymentId(
  razorpayPaymentId: string,
  refundStatus: 'processed' | 'failed',
  refundId?: string,
  refundBankReferenceNumber?: string,
): Promise<void> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('razorpayPaymentId', '==', razorpayPaymentId)
    .limit(1)
    .get();
  const entry = snapshot.docs[0];
  if (!entry) {
    return;
  }
  const data = entry.data() as OrderDocument | undefined;
  if (!data) {
    return;
  }
  // Never downgrade an already-processed refund.
  if (data.refundStatus === 'processed' && refundStatus === 'failed') {
    return;
  }
  // Ignore duplicate events, unless they carry a bank reference to record.
  if (
    data.refundStatus === refundStatus &&
    !(refundStatus === 'processed' && refundBankReferenceNumber)
  ) {
    return;
  }
  if (refundStatus === 'processed') {
    // Already processed: just backfill identifiers, keep original timestamps/TTL.
    if (data.refundStatus === 'processed') {
      await entry.ref.update({
        ...(refundId ? { refundId } : {}),
        ...(refundBankReferenceNumber ? { refundBankReferenceNumber } : {}),
      });
      return;
    }
    const processedAt = new Date();
    await entry.ref.update({
      refundStatus: 'processed',
      refundProcessedAt: processedAt.toISOString(),
      ...(data.status === 'Cancelled'
        ? { expireAt: cancelledOrderRefundExpireAt(processedAt) }
        : {}),
      ...(refundId ? { refundId } : {}),
      ...(refundBankReferenceNumber ? { refundBankReferenceNumber } : {}),
    });
    return;
  }
  await entry.ref.update({
    refundStatus: 'failed',
    refundLastError: 'Razorpay reported refund.failed',
  });
}
 
export type RefundClaimOutcome =
  'claimed' | 'missing' | 'not-eligible' | 'exhausted';
 
export async function claimOrderRefundAttempt(
  orderId: string,
  maxAttempts: number,
): Promise<RefundClaimOutcome> {
  const found = await findOrderByOrderId(orderId);
  if (!found) {
    return 'missing';
  }
 
  const db = getCanteenFirestore();
  return db.runTransaction(async (tx) => {
    const ref = db.collection('orders').doc(found.id);
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) {
      return 'missing';
    }
    const current = snapshot.data() as OrderDocument | undefined;
    if (!current || current.orderId !== orderId) {
      return 'missing';
    }
    if (
      current.status !== 'Cancelled' ||
      (current.refundStatus !== 'pending' && current.refundStatus !== 'failed')
    ) {
      return 'not-eligible';
    }
    const attempts = current.refundAttempts ?? 0;
    if (attempts >= maxAttempts) {
      return 'exhausted';
    }
    tx.update(ref, { refundAttempts: attempts + 1, refundStatus: 'pending' });
    return 'claimed';
  });
}
 