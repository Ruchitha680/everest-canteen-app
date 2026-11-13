import { useMemo } from 'react';

import { useCart } from '../context/CartContext';
import { useMenuData } from '../../menu/context/MenuDataContext';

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
