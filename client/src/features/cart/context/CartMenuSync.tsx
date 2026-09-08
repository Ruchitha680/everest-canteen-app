import { useEffect, useRef } from 'react';

import type { MenuItem } from '../../menu/types';
import { useMenuData } from '../../menu/context/MenuDataContext';
import { useCart } from './CartContext';
import { useCartWarning } from './CartWarningContext';

export function CartMenuSync() {
  const { quantities, remove, seedMinQuantities } = useCart();
  const { items } = useMenuData();
  const { recordRemoval } = useCartWarning();
  const prevItemsRef = useRef<MenuItem[]>(items);

  useEffect(() => {
    const prevItems = prevItemsRef.current;
    prevItemsRef.current = items;

    // An item with a chef-set minimum quantity starts in the cart at that
    // minimum so the stepper never shows a starting count below the floor.
    // Items the user has already removed are skipped by seedMinQuantities.
    const seedMins: Record<string, number> = {};
    for (const item of items) {
      if (
        item.isAvailable &&
        item.minQuantity !== null &&
        item.minQuantity > 0 &&
        (quantities[item.id] ?? 0) === 0
      ) {
        seedMins[item.id] = item.minQuantity;
      }
    }
    if (Object.keys(seedMins).length > 0) {
      seedMinQuantities(seedMins);
    }

    const prevMap = new Map(prevItems.map((m) => [m.id, m]));

    for (const [itemId, qty] of Object.entries(quantities)) {
      if (qty <= 0) continue;

      const current = items.find((m) => m.id === itemId);
      const prev = prevMap.get(itemId);

      if (!current) {
        remove(itemId);
        const name = prev?.name ?? itemId;
        recordRemoval(itemId, name);
        continue;
      }

      if (!current.isAvailable) {
        recordRemoval(itemId, current.name);
        continue;
      }
    }
  }, [items, quantities, remove, recordRemoval, seedMinQuantities]);

  return null;
}
