import { getFirestore } from 'firebase-admin/firestore';

import type { MenuItemDocument } from '../types/cart';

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
