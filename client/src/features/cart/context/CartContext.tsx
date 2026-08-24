import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { ApiError } from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { clampQuantity } from '../../menu/services/menuService';
import {
  addItemToCart,
  removeItemFromCart,
  setCart,
} from '../services/cartApi';

type CartQuantities = Record<string, number>;

export type CartSyncErrorKey = 'network' | 'unavailable' | 'notFound' | 'auth';

const ERROR_KEY_BY_CODE: Partial<Record<ApiError['code'], CartSyncErrorKey>> = {
  CONFLICT: 'unavailable',
  NOT_FOUND: 'notFound',
  UNAUTHORIZED: 'auth',
};

function errorKeyFor(err: unknown): CartSyncErrorKey {
  const code = err instanceof ApiError ? err.code : undefined;
  return (code && ERROR_KEY_BY_CODE[code]) || 'network';
}

interface CartValue {
  quantities: CartQuantities;
  quantityOf: (itemId: string) => number;
  hasItems: boolean;
  increment: (itemId: string) => void;
  decrement: (itemId: string) => void;
  remove: (itemId: string) => void;
  reset: () => void;
  errorKey: CartSyncErrorKey | null;
  dismissError: () => void;
}

const CartContext = createContext<CartValue | null>(null);

export const CART_SYNC_DEBOUNCE_MS = 300;

export function CartProvider({ children }: { children: ReactNode }) {
  const [quantities, setQuantities] = useState<CartQuantities>({});
  const [errorKey, setErrorKey] = useState<CartSyncErrorKey | null>(null);

  const pendingAdds = useRef(0);
  const lastRemoved = useRef<{ itemId: string; qty: number } | null>(null);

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

  const remove = useCallback((itemId: string) => {
    setQuantities((current) => {
      lastRemoved.current = { itemId, qty: current[itemId] ?? 0 };
      const next = { ...current };
      delete next[itemId];
      return next;
    });

    removeItemFromCart(itemId)
      .then(() => undefined)
      .catch((err: unknown) => {
        const snapshot = lastRemoved.current;
        if (snapshot && snapshot.itemId === itemId && snapshot.qty > 0) {
          setQuantities((current) => ({
            ...current,
            [itemId]: snapshot.qty,
          }));
        }
        setErrorKey(errorKeyFor(err));
      });
  }, []);

  const hasItems = useMemo(
    () => Object.values(quantities).some((qty) => qty > 0),
    [quantities],
  );

  // Mirror the authoritative local cart to the server (debounced) so payment
  // confirmation can snapshot exactly what the user sees.
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSyncedRef = useRef<string | null>(null);
  useEffect(() => {
    const snapshot = JSON.stringify(quantities);
    if (snapshot === lastSyncedRef.current) {
      return;
    }
    if (syncTimer.current) {
      clearTimeout(syncTimer.current);
    }
    syncTimer.current = setTimeout(() => {
      let auth: ReturnType<typeof getFirebaseAuth>;
      try {
        auth = getFirebaseAuth();
      } catch {
        return;
      }
      if (!auth.currentUser) {
        return;
      }
      setCart(quantities)
        .then(() => {
          lastSyncedRef.current = snapshot;
        })
        .catch(() => undefined);
    }, CART_SYNC_DEBOUNCE_MS);
    return () => {
      if (syncTimer.current) {
        clearTimeout(syncTimer.current);
      }
    };
  }, [quantities]);

  const value = useMemo<CartValue>(
    () => ({
      quantities,
      quantityOf: (itemId) => clampQuantity(quantities[itemId] ?? 0),
      hasItems,
      increment,
      decrement: (itemId) => {
        mutate(itemId, -1);
      },
      remove,
      reset: () => {
        setQuantities({});
      },
      errorKey,
      dismissError: () => setErrorKey(null),
    }),
    [quantities, hasItems, increment, mutate, remove, errorKey],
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
