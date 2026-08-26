import { useMemo } from 'react';

import { useCart } from '../context/CartContext';
import { useMenuData } from '../../menu/context/MenuDataContext';

export interface ItemValidation {
  itemId: string;
  itemName: string;
  isUnavailable: boolean;
  isBelowMinimum: boolean;
  requiredMinimum: number | null;
  currentQuantity: number;
}

export interface CartValidationResult {
  hasUnavailableItems: boolean;
  hasQuantityViolations: boolean;
  canPlaceOrder: boolean;
  itemValidations: ItemValidation[];
}

export function useCartValidation(): CartValidationResult {
  const { quantities, quantityOf } = useCart();
  const { items } = useMenuData();

  return useMemo(() => {
    const entries = Object.entries(quantities).filter(([, qty]) => qty > 0);

    if (entries.length === 0) {
      return {
        hasUnavailableItems: false,
        hasQuantityViolations: false,
        canPlaceOrder: false,
        itemValidations: [],
      };
    }

    const itemValidations: ItemValidation[] = entries.map(([itemId, _qty]) => {
      const menuItem = items.find((m) => m.id === itemId);
      const isUnavailable = menuItem ? !menuItem.isAvailable : true;
      const minQty = menuItem?.minQuantity ?? null;
      const currentQuantity = quantityOf(itemId);
      const isBelowMinimum =
        minQty !== null ? currentQuantity < minQty : false;

      return {
        itemId,
        itemName: menuItem?.name ?? itemId,
        isUnavailable,
        isBelowMinimum,
        requiredMinimum: minQty,
        currentQuantity,
      };
    });

    const hasUnavailableItems = itemValidations.some((v) => v.isUnavailable);
    const hasQuantityViolations = itemValidations.some(
      (v) => v.isBelowMinimum,
    );
    const canPlaceOrder = !hasUnavailableItems && !hasQuantityViolations;

    return {
      hasUnavailableItems,
      hasQuantityViolations,
      canPlaceOrder,
      itemValidations,
    };
  }, [quantities, items, quantityOf]);
}
