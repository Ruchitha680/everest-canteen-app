import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import type { ReactNode } from 'react';

import { ApiError } from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { clampQuantity } from '../../menu/services/menuService';
import {
  addItemToCart,
  getCart,
  removeItemFromCart,
  setCart,
} from '../services/cartApi';
import {
  loadCartQuantities,
  saveCartQuantities,
} from '../services/cartStorage';
import { useSession } from '../../auth/context/SessionContext';

export type CartQuantities = Record<string, number>;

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
  increment: (
    itemId: string,
    minQuantity?: number,
    maxQuantity?: number,
  ) => void;
  decrement: (itemId: string, minQuantity?: number) => void;
  remove: (itemId: string) => void;
  reset: () => void;
  errorKey: CartSyncErrorKey | null;
  dismissError: () => void;
  adjustMinQuantities: (mins: Record<string, number>) => void;
  /** Seeds items that aren't in the cart yet (qty 0) up to their chef
   *  configured minimum, so the stepper starts at the minimum quantity.
   *  Items the user has deliberately removed are left alone. */
  seedMinQuantities: (mins: Record<string, number>) => void;
}

const CartContext = createContext<CartValue | null>(null);

export const CART_SYNC_DEBOUNCE_MS = 300;

/**
 * Hard ceiling for end-user orders. Regardless of any per-item max the chef
 * configures, a single item can never be ordered past this count.
 */
export const USER_MAX_QUANTITY = 20;

function quantitiesFromServerCart(
  items: Array<{ itemId: string; qty: number }>,
): CartQuantities {
  const next: CartQuantities = {};
  for (const entry of items) {
    if (
      entry &&
      typeof entry.itemId === 'string' &&
      entry.itemId.length > 0 &&
      typeof entry.qty === 'number' &&
      entry.qty > 0
    ) {
      next[entry.itemId] = clampQuantity(entry.qty);
    }
  }
  return next;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { uid } = useSession();
  const [quantities, setQuantities] = useState<CartQuantities>({});
  const [errorKey, setErrorKey] = useState<CartSyncErrorKey | null>(null);

  const pendingAdds = useRef(0);
  const lastRemoved = useRef<{ itemId: string; qty: number } | null>(null);
  const lastPersistedRef = useRef<string | null>(null);
  // Items the user has explicitly removed this session. seedMinQuantities
  // skips them so a deliberate decrease-to-zero is never silently undone.
  const clearedMinItemsRef = useRef<Set<string>>(new Set());

  // Mirror the authoritative local cart to the server (debounced) so payment
  // confirmation can snapshot exactly what the user sees. lastSyncedRef holds
  // the JSON snapshot already mirrored to the server; mirror-skip it so a
  // fresh mount can't push an accidentally-empty cart over the server copy.
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSyncedRef = useRef<string>('{}');

  // Hydrate from local storage on mount (silent — font gate masks timing).
  // Track the uid that was last hydrated so we re-load when auth resolves
  // (uid goes from null → real value after Firebase init).
  const hydratedUidRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (hydratedUidRef.current === uid) {
      return;
    }
    hydratedUidRef.current = uid;
    // A fresh reconciliation pass must not inherit a stale snapshot from the
    // previous session (which would let the empty-cart wipe corrupt the
    // server copy before the restore below resolves).
    lastSyncedRef.current = '{}';
    loadCartQuantities(uid).then((loaded) => {
      const localSnapshot = JSON.stringify(loaded);
      lastPersistedRef.current = localSnapshot;
      if (uid === null) {
        // Guest session — the on-device guest cart is authoritative here.
        setQuantities(loaded);
        return;
      }
      // Authenticated session — restore the previous device's server cart
      // exactly; when the server has no cart at all (or is unreachable) keep
      // the device-local cart so the pre-login (guest) items carry over.
      getCart()
        .then((serverCart) => {
          if (serverCart) {
            // Server has a cart document (possibly empty). Adopt it exactly so
            // removals — including "remove all → empty" — propagate across
            // devices regardless of any stale device-local leftovers.
            const adopted = quantitiesFromServerCart(serverCart.items);
            lastSyncedRef.current = JSON.stringify(adopted);
            setQuantities(adopted);
            return;
          }
          // Server has no cart document at all (first login / never synced).
          // Keep the device-local guest cart so first-time sign-in carries over.
          if (Object.keys(loaded).length > 0) {
            setQuantities(loaded);
          }
        })
        .catch(() => {
          if (Object.keys(loaded).length > 0) {
            setQuantities(loaded);
          }
        });
    });
  }, [uid]);

  // Persist to local storage on every mutation (debounced).
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestQuantitiesRef = useRef(quantities);
  latestQuantitiesRef.current = quantities;
  const latestUidRef = useRef(uid);
  latestUidRef.current = uid;
  useEffect(() => {
    const snapshot = JSON.stringify(quantities);
    if (snapshot === lastPersistedRef.current) {
      return;
    }
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
    }
    persistTimer.current = setTimeout(() => {
      saveCartQuantities(uid, quantities).then(() => {
        lastPersistedRef.current = snapshot;
      });
    }, CART_SYNC_DEBOUNCE_MS);
    return () => {
      if (persistTimer.current) {
        clearTimeout(persistTimer.current);
      }
    };
  }, [quantities, uid]);

  // Browser page unload (refresh / close) fires beforeunload, NOT React
  // cleanup. Save synchronously via AsyncStorage (which maps to localStorage
  // on web and is synchronous under the hood).
  useEffect(() => {
    if (Platform.OS !== 'web') {
      return undefined;
    }
    const handleBeforeUnload = () => {
      const pendingSnapshot = JSON.stringify(latestQuantitiesRef.current);
      if (pendingSnapshot !== lastPersistedRef.current) {
        saveCartQuantities(latestUidRef.current, latestQuantitiesRef.current)
          .then(() => {
            lastPersistedRef.current = pendingSnapshot;
          })
          .catch(() => undefined);
      }
      if (pendingSnapshot === lastSyncedRef.current) {
        return;
      }
      let auth: ReturnType<typeof getFirebaseAuth>;
      try {
        auth = getFirebaseAuth();
      } catch {
        return;
      }
      if (!auth.currentUser) {
        return;
      }
      setCart(latestQuantitiesRef.current)
        .then(() => {
          lastSyncedRef.current = pendingSnapshot;
        })
        .catch(() => undefined);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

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

  const quantitiesRef = useRef(quantities);
  quantitiesRef.current = quantities;

  const increment = useCallback(
    (itemId: string, minQuantity?: number, maxQuantity?: number) => {
      const currentQty = quantitiesRef.current[itemId] ?? 0;
      // The chef-configured max is the sole ceiling; when an item has none
      // (null/legacy) we fall back to a sane default so "+" stays bounded.
      const effectiveMax =
        typeof maxQuantity === 'number' && maxQuantity > 0
          ? maxQuantity
          : USER_MAX_QUANTITY;
      const bounded = (value: number) => Math.min(effectiveMax, value);
      const delta =
        currentQty === 0 && typeof minQuantity === 'number' && minQuantity > 1
          ? minQuantity
          : 1;
      const next = bounded(currentQty + delta);
      mutate(itemId, next > currentQty ? next - currentQty : 0);
      const added = next > currentQty ? next - currentQty : 0;
      pendingAdds.current += added;

      for (let i = 0; i < added; i += 1) {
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
      }
    },
    [mutate, handleIncrementFailure],
  );

  const remove = useCallback((itemId: string) => {
    clearedMinItemsRef.current.add(itemId);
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

  const adjustMinQuantities = useCallback((mins: Record<string, number>) => {
    setQuantities((current) => {
      let changed = false;
      const next = { ...current };
      for (const [itemId, minQty] of Object.entries(mins)) {
        const currentQty = current[itemId] ?? 0;
        if (currentQty > 0 && minQty > 1 && currentQty < minQty) {
          next[itemId] = clampQuantity(minQty);
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, []);

  const seedMinQuantities = useCallback((mins: Record<string, number>) => {
    setQuantities((current) => {
      let changed = false;
      const next = { ...current };
      for (const [itemId, minQty] of Object.entries(mins)) {
        if (minQty <= 0) {
          continue;
        }
        if (clearedMinItemsRef.current.has(itemId)) {
          continue;
        }
        if ((current[itemId] ?? 0) === 0) {
          next[itemId] = clampQuantity(minQty);
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, []);

  const hasItems = useMemo(
    () => Object.values(quantities).some((qty) => qty > 0),
    [quantities],
  );

  // Mirror the authoritative local cart to the server (debounced) so payment
  // confirmation can snapshot exactly what the user sees.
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
      decrement: (itemId, minQuantity?: number) => {
        const currentQty = quantitiesRef.current[itemId] ?? 0;
        if (
          typeof minQuantity === 'number' &&
          minQuantity > 1 &&
          currentQty === minQuantity
        ) {
          remove(itemId);
          return;
        }
        mutate(itemId, -1);
      },
      remove,
      adjustMinQuantities,
      seedMinQuantities,
      reset: () => {
        clearedMinItemsRef.current.clear();
        setQuantities({});
      },
      errorKey,
      dismissError: () => setErrorKey(null),
    }),
    [
      quantities,
      hasItems,
      increment,
      mutate,
      remove,
      adjustMinQuantities,
      seedMinQuantities,
      errorKey,
    ],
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
