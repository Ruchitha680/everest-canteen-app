import { getFirestore } from 'firebase-admin/firestore';

import type { MenuItemDocument } from '../types/cart';

/**
 * Reads one seeded menu item. Returns null when the id is unknown so callers can
 * decide their own "not found" semantics.
 */
export async function getMenuItem(
  itemId: string,
): Promise<MenuItemDocument | null> {
  const snapshot = await getFirestore().doc(`menuItems/${itemId}`).get();

  if (!snapshot.exists) {
    return null;
  }

  const data = snapshot.data() ?? {};
  return {
    id: snapshot.id,
    name: data.name as string,
    price: data.price as number,
    available: data.available as boolean,
  };
}
