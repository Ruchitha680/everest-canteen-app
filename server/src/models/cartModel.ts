import { getCanteenFirestore } from '../config/firebase';

import type { CartDocument, CartItemEntry } from '../types/cart';

export async function getCart(uid: string): Promise<CartDocument | null> {
  const db = getCanteenFirestore();
  const snapshot = await db.doc(`carts/${uid}`).get();
  if (!snapshot.exists) {
    return null;
  }
  return snapshot.data() as CartDocument;
}

export async function addItemAtomic(
  uid: string,
  entry: Omit<CartItemEntry, 'qty'>,
): Promise<CartDocument> {
  const db = getCanteenFirestore();

  return db.runTransaction(async (tx) => {
    const ref = db.doc(`carts/${uid}`);
    const snapshot = await tx.get(ref);
    const current = (snapshot.exists ? snapshot.data() : undefined) as
      CartDocument | undefined;

    const items = current?.items ? [...current.items] : [];
    const existing = items.find((i) => i.itemId === entry.itemId);

    if (existing) {
      const nextQty = existing.qty + 1;
      items[items.indexOf(existing)] = { ...existing, qty: nextQty };
    } else {
      items.push({ ...entry, qty: 1 });
    }

    const updated: CartDocument = { items, updatedAt: Date.now() };
    tx.set(ref, updated, { merge: true });

    return updated;
  });
}

export async function replaceCart(
  uid: string,
  items: CartItemEntry[],
): Promise<CartDocument> {
  const db = getCanteenFirestore();
  const updated: CartDocument = { items, updatedAt: Date.now() };
  await db.doc(`carts/${uid}`).set(updated);
  return updated;
}

export async function deleteCart(uid: string): Promise<boolean> {
  const db = getCanteenFirestore();
  const ref = db.doc(`carts/${uid}`);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    return false;
  }
  await ref.delete();
  return true;
}
