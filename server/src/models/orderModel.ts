import { getCanteenFirestore } from '../config/firebase';
import { Timestamp } from 'firebase-admin/firestore';
import { randomInt } from 'node:crypto';

import type { OrderDocument } from '../types/order';
import { ONGOING_ORDER_STATUSES } from '../types/order';

export const ORDER_TTL_HOURS = 72;

export function isOngoingOrderStatus(status: OrderDocument['status']): boolean {
  return (ONGOING_ORDER_STATUSES as readonly string[]).includes(status);
}

const MAX_ORDER_ID_ATTEMPTS = 5;

export async function mintOrderId(): Promise<string> {
  for (let attempt = 0; attempt < MAX_ORDER_ID_ATTEMPTS; attempt += 1) {
    const candidate = `ORD-${randomInt(1000, 10000)}`;
    if (!(await orderIdExists(candidate))) {
      return candidate;
    }
  }
  throw new Error('Unable to allocate a unique order reference');
}

export function orderExpireAt(completedAt: Date): Timestamp {
  return Timestamp.fromDate(
    new Date(completedAt.getTime() + ORDER_TTL_HOURS * 60 * 60 * 1000),
  );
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
  return now.getTime() - completedMs < ORDER_TTL_HOURS * 60 * 60 * 1000;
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

export async function listConfirmedOrdersNewestFirst(): Promise<
  OrderDocument[]
> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', 'in', [...ONGOING_ORDER_STATUSES])
    .get();
  return snapshot.docs
    .map((entry) => entry.data() as OrderDocument)
    .filter((order) => isOngoingOrderStatus(order.status))
    .sort((a, b) => {
      if (a.createdAt !== b.createdAt) {
        return a.createdAt < b.createdAt ? 1 : -1;
      }
      return a.orderId < b.orderId ? 1 : a.orderId > b.orderId ? -1 : 0;
    });
}

export async function listDoneOrdersDescending(): Promise<OrderDocument[]> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', '==', 'Done')
    .get();
  return snapshot.docs
    .map((entry) => entry.data() as OrderDocument)
    .filter((order) => order.status === 'Done')
    .sort((a, b) => {
      if (a.createdAt !== b.createdAt) {
        return a.createdAt < b.createdAt ? 1 : -1;
      }
      return a.orderId < b.orderId ? 1 : a.orderId > b.orderId ? -1 : 0;
    });
}

export type OrderAcceptedOutcome = 'updated' | 'missing' | 'already-accepted';

export async function transitionOrderToAccepted(
  orderId: string,
): Promise<OrderAcceptedOutcome> {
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
    if (current.status !== 'Confirmed') {
      return 'already-accepted';
    }
    tx.update(ref, { status: 'Accepted' });
    return 'updated';
  });
}

export type OrderDoneOutcome = 'updated' | 'missing' | 'already-done';

export async function transitionOrderToDone(
  orderId: string,
): Promise<OrderDoneOutcome> {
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
    if (current.status === 'Done') {
      return 'already-done';
    }
    const completedAt = new Date();
    tx.update(ref, {
      status: 'Done',
      completedAt: completedAt.toISOString(),
      expireAt: orderExpireAt(completedAt),
    });
    return 'updated';
  });
}
