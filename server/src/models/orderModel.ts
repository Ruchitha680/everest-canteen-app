import { getCanteenFirestore } from '../config/firebase';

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

export async function createOrder(doc: OrderDocument): Promise<void> {
  const db = getCanteenFirestore();
  await db.collection('orders').add(doc);
}

export async function listOrdersByUid(uid: string): Promise<OrderDocument[]> {
  const db = getCanteenFirestore();
  const snapshot = await db.collection('orders').where('uid', '==', uid).get();
  return snapshot.docs.map((entry) => entry.data() as OrderDocument);
}
