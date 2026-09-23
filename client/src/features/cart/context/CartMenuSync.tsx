import { useEffect, useRef } from 'react';

import type { MenuItem } from '../../menu/types';
import { useMenuData } from '../../menu/context/MenuDataContext';
import { useSession } from '../../auth/context/SessionContext';
import { useCart } from './CartContext';
import { useCartWarning } from './CartWarningContext';
import { hasSeededSweepRun, markSeededSweepRun } from '../services/cartStorage';

export function CartMenuSync() {
  const { quantities, remove, hydrated } = useCart();
  const { items, isMenuReady } = useMenuData();
  const { uid } = useSession();
  const { recordRemoval } = useCartWarning();
  const prevItemsRef = useRef<MenuItem[]>(items);
  const sweepStartedRef = useRef(false);

  // One-time cleanup: older builds auto-added every available item with a
  // min-quantity to the cart on each load. Strip any of those stale auto-seeded
  // entries exactly once (per device) once the live menu and cart both settle.
  useEffect(() => {
    if (!isMenuReady || !hydrated || sweepStartedRef.current) {
      return;
    }
    sweepStartedRef.current = true;
    void (async () => {
      const alreadySwept = await hasSeededSweepRun(uid);
      if (alreadySwept) {
        return;
      }
      const seededIds = new Set(
        items
          .filter(
            (item) =>
              typeof item.minQuantity === 'number' && item.minQuantity > 0,
          )
          .map((item) => item.id),
      );
      for (const [itemId, qty] of Object.entries(quantities)) {
        if (qty > 0 && seededIds.has(itemId)) {
          remove(itemId);
        }
      }
      await markSeededSweepRun(uid);
    })();
  }, [isMenuReady, hydrated, items, quantities, remove, uid]);

  useEffect(() => {
    const prevItems = prevItemsRef.current;
    prevItemsRef.current = items;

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
  }, [items, quantities, remove, recordRemoval]);

  return null;
}
