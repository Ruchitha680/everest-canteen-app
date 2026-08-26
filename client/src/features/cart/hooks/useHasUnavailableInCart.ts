import { useMemo } from 'react';

import { useCart } from '../context/CartContext';
import { useMenuData } from '../../menu/context/MenuDataContext';

/**
 * Returns true when the cart contains at least one item whose menu entry
 * has `isAvailable === false`.  Used to render the red warning dot on the
 * orders tab.
 */
export function useHasUnavailableInCart(): boolean {
  const { quantities } = useCart();
  const { items } = useMenuData();

  return useMemo(() => {
    const menuItemMap = new Map(items.map((m) => [m.id, m]));
    return Object.entries(quantities).some(([id, qty]) => {
      if (qty <= 0) return false;
      const menu = menuItemMap.get(id);
      return menu !== undefined && !menu.isAvailable;
    });
  }, [items, quantities]);
}
