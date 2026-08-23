import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { clampQuantity } from '../../menu/services/menuService';

type CartQuantities = Record<string, number>;

interface CartValue {
  quantities: CartQuantities;
  quantityOf: (itemId: string) => number;
  increment: (itemId: string) => void;
  decrement: (itemId: string) => void;
  reset: () => void;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [quantities, setQuantities] = useState<CartQuantities>({});

  const mutate = useCallback((itemId: string, delta: number) => {
    setQuantities((current) => ({
      ...current,
      [itemId]: clampQuantity((current[itemId] ?? 0) + delta),
    }));
  }, []);

  const value = useMemo<CartValue>(
    () => ({
      quantities,
      quantityOf: (itemId) => clampQuantity(quantities[itemId] ?? 0),
      increment: (itemId) => {
        mutate(itemId, 1);
      },
      decrement: (itemId) => {
        mutate(itemId, -1);
      },
      reset: () => {
        setQuantities({});
      },
    }),
    [quantities, mutate],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const value = useContext(CartContext);
  if (!value) {
    throw new Error('useCart must be used inside a CartProvider');
  }
  return value;
}
