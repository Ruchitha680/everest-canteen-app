import { getCanteenFirestore } from '../config/firebase';

import type { MenuItemDocument } from '../types/cart';

export async function getMenuItem(
  itemId: string,
): Promise<MenuItemDocument | null> {
  const snapshot = await getCanteenFirestore().doc(`menuItems/${itemId}`).get();

  if (!snapshot.exists) {
    return null;
  }

  const data = snapshot.data() ?? {};

  return {
    id: snapshot.id,
    name: data.name as string,
    price: data.price as number,
    available: (data.isAvailable ?? data.available) as boolean,
    minQuantity: (data.minQuantity as number | null) ?? null,
    maxQuantity: (data.maxQuantity as number | null) ?? null,
    categoryId: (data.categoryId as string) ?? '',
  };
}
