import { getFirestore } from 'firebase-admin/firestore';

import type { CartDocument, CartItemEntry } from '../types/cart';

/**
 * Adds one unit of an item to the user's cart inside a Firestore transaction.
 * Concurrent calls for the same cart therefore SUM instead of overwriting each
 * other: the read-modify-write is atomic. Returns the stored document state.
 */
export async function addItemAtomic(
  uid: string,
  entry: Omit<CartItemEntry, 'qty'>,
): Promise<CartDocument> {
  const db = getFirestore();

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
