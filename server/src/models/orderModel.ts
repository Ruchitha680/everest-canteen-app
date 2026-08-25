import { getCanteenFirestore } from '../config/firebase';
import type { DocumentReference } from 'firebase-admin/firestore';

import type { OrderDocument } from '../types/order';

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

export async function createOrder(doc: OrderDocument): Promise<void> {
  const db = getCanteenFirestore();
  await db.collection('orders').add(doc);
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
    .where('status', '==', 'Confirmed')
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
    .where('status', '==', 'Confirmed')
    .get();
  return snapshot.docs
    .map((entry) => entry.data() as OrderDocument)
    .filter((order) => order.status === 'Confirmed')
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

export type OrderDoneOutcome = 'updated' | 'missing' | 'already-done';

/**
 * Completes exactly one order transactionally (spec 009 US2): the status is
 * re-read inside the transaction so concurrent double-completions converge
 * on a single 'updated' outcome.
 */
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
    tx.update(ref, { status: 'Done' });
    return 'updated';
  });
}

/**
 * Returns document references for Done orders, limited to the given batch
 * size. Used by the cleanup service to delete completed orders in batches.
 */
export async function listDoneOrdersForDeletion(
  limit: number,
): Promise<DocumentReference[]> {
  const db = getCanteenFirestore();
  const snapshot = await db
    .collection('orders')
    .where('status', '==', 'Done')
    .limit(limit)
    .get();
  return snapshot.docs.map((entry) => entry.ref);
}
