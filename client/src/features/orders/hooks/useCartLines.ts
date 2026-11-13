import { useMemo } from 'react';

import { useMenuData } from '../../menu/context/MenuDataContext';
import { useCart } from '../../cart/context/CartContext';
import { useCartValidation } from '../../cart/hooks/useCartValidation';
import strings from '../../../constants/strings.json';
import type { CartLine, CartTotals } from '../types';

export function useCartLines(): { lines: CartLine[]; totals: CartTotals } {
  const cart = useCart();
  const { items } = useMenuData();
  const validation = useCartValidation();

  const lines = useMemo(
    () =>
      Object.entries(cart.quantities)
        .map(([itemId, qty]) => {
          const item = items.find((candidate) => candidate.id === itemId);

          if (!item || qty <= 0) {
            return null;
          }

          const itemValidation = validation.itemValidations.find(
            (value) => value.itemId === itemId,
          );

          return {
            id: itemId,
            name: item.name,
            price: item.price,
            imageUrl: item.imageUrl,
            qty,
            minQuantity: item.minQuantity,
            maxQuantity: item.maxQuantity ?? null,
            isUnavailable: itemValidation?.isUnavailable ?? false,
            isBelowMinimum: itemValidation?.isBelowMinimum ?? false,
            requiredMinimum: itemValidation?.requiredMinimum ?? null,
          };
        })
        .filter((line): line is NonNullable<typeof line> => line !== null),
    [cart.quantities, items, validation.itemValidations],
  );

  const totals = useMemo(() => {
    const payableLines = lines.filter((line) => !line.isUnavailable);

    const totalItems = payableLines.reduce((sum, line) => sum + line.qty, 0);

    const amount = payableLines.reduce(
      (sum, line) => sum + line.price * line.qty,
      0,
    );

    const countLabel =
      totalItems === 1
        ? strings.orders.itemsCountOne.replace('{count}', '1')
        : strings.orders.itemsCountOther.replace('{count}', String(totalItems));

    return {
      totalItems,
      formattedTotal: amount % 1 === 0 ? `₹${amount}` : `₹${amount.toFixed(2)}`,
      countLabel,
    };
  }, [lines]);

  return { lines, totals };
}
