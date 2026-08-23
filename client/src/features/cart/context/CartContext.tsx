import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { ApiError } from '../../../services/api/apiClient';
import { clampQuantity } from '../../menu/services/menuService';
import { addItemToCart } from '../services/cartApi';

type CartQuantities = Record<string, number>;

export type CartSyncErrorKey = 'network' | 'unavailable' | 'notFound' | 'auth';

const ERROR_KEY_BY_CODE: Partial<Record<ApiError['code'], CartSyncErrorKey>> = {
  CONFLICT: 'unavailable',
  NOT_FOUND: 'notFound',
};

function errorKeyFor(err: unknown): CartSyncErrorKey {
  const code = err instanceof ApiError ? err.code : undefined;
  return (code && ERROR_KEY_BY_CODE[code]) || 'network';
}

interface CartValue {
  quantities: CartQuantities;
  quantityOf: (itemId: string) => number;
  increment: (itemId: string) => void;
  decrement: (itemId: string) => void;
  reset: () => void;
  errorKey: CartSyncErrorKey | null;
  dismissError: () => void;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [quantities, setQuantities] = useState<CartQuantities>({});
  const [errorKey, setErrorKey] = useState<CartSyncErrorKey | null>(null);

  const pendingAdds = useRef(0);

  const mutate = useCallback((itemId: string, delta: number) => {
    setQuantities((current) => ({
      ...current,
      [itemId]: clampQuantity((current[itemId] ?? 0) + delta),
    }));
  }, []);

  const handleIncrementFailure = useCallback((itemId: string, err: unknown) => {
    pendingAdds.current = Math.max(0, pendingAdds.current - 1);
    setQuantities((current) => ({
      ...current,
      [itemId]: clampQuantity((current[itemId] ?? 1) - 1),
    }));
    setErrorKey(errorKeyFor(err));
  }, []);

  const increment = useCallback(
    (itemId: string) => {
      mutate(itemId, 1);
      pendingAdds.current += 1;

      addItemToCart(itemId)
        .then((result) => {
          if (!result.synced) {
            pendingAdds.current = Math.max(0, pendingAdds.current - 1);
            return;
          }
          pendingAdds.current = Math.max(0, pendingAdds.current - 1);
        })
        .catch((err: unknown) => {
          handleIncrementFailure(itemId, err);
        });
    },
    [mutate, handleIncrementFailure],
  );

  const value = useMemo<CartValue>(
    () => ({
      quantities,
      quantityOf: (itemId) => clampQuantity(quantities[itemId] ?? 0),
      increment,
      decrement: (itemId) => {
        mutate(itemId, -1);
      },
      reset: () => {
        setQuantities({});
      },
      errorKey,
      dismissError: () => setErrorKey(null),
    }),
    [quantities, increment, mutate, errorKey],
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
