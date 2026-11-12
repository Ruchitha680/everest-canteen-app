import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import type { ReactNode } from 'react';

import { ApiError } from '../../../services/api/apiClient';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { clampQuantity } from '../../menu/services/menuService';
import {
  addItemToCart,
  getCart,
  removeCartItemLocally,
  setCart,
} from '../services/cartApi';
import {
  loadCartQuantities,
  saveCartQuantities,
  loadCookingRequest,
  saveCookingRequest,
  subscribeToCartStorage,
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
  cookingRequest: string;
  setCookingRequest: (text: string) => void;
  hasItems: boolean;
  hydrated: boolean;
  increment: (
    itemId: string,
    minQuantity?: number,
    maxQuantity?: number,
  ) => void;
  decrement: (itemId: string, minQuantity?: number) => void;
  remove: (itemId: string) => void;
  replace: (next: CartQuantities) => void;
  reset: () => void;
  errorKey: CartSyncErrorKey | null;
  dismissError: () => void;
  adjustMinQuantities: (mins: Record<string, number>) => void;
}

const CartContext = createContext<CartValue | null>(null);

export const CART_SYNC_DEBOUNCE_MS = 300;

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
  const [cookingRequest, setCookingRequestState] = useState('');
  const [errorKey, setErrorKey] = useState<CartSyncErrorKey | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const pendingAdds = useRef(0);
  const lastRemoved = useRef<{ itemId: string; qty: number } | null>(null);
  const lastPersistedRef = useRef<string | null>(null);
  const lastPersistedRequestRef = useRef<string>('');
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSyncedRef = useRef<string>('{}');
  useEffect(() => {
    lastSyncedRef.current = '{}';
    let cancelled = false;
    const serverCart =
      uid === null ? Promise.resolve(null) : getCart().catch(() => null);

    Promise.all([
      loadCartQuantities(uid),
      loadCookingRequest(uid),
      serverCart,
    ]).then(([loaded, loadedRequest, restoredCart]) => {
      if (cancelled) {
        return;
      }

      const localSnapshot = JSON.stringify(loaded);
      lastPersistedRef.current = localSnapshot;
      const adoptRequest = () => {
        lastPersistedRequestRef.current = loadedRequest;
        setCookingRequestState(loadedRequest);
      };
      if (uid === null) {
        setQuantities(loaded);
        adoptRequest();
        setHydrated(true);
        return;
      }
      if (restoredCart) {
        const adopted = quantitiesFromServerCart(restoredCart.items);
        lastSyncedRef.current = JSON.stringify(adopted);
        setQuantities(adopted);
        adoptRequest();
        setHydrated(true);
        return;
      }
      if (Object.keys(loaded).length > 0) {
        setQuantities(loaded);
      }
      adoptRequest();
      setHydrated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [uid]);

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

  const persistRequestTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const latestRequestRef = useRef(cookingRequest);
  latestRequestRef.current = cookingRequest;
  useEffect(() => {
    const snapshot = cookingRequest;
    if (snapshot === lastPersistedRequestRef.current) {
      return;
    }
    if (persistRequestTimer.current) {
      clearTimeout(persistRequestTimer.current);
    }
    persistRequestTimer.current = setTimeout(() => {
      saveCookingRequest(uid, snapshot).then(() => {
        lastPersistedRequestRef.current = snapshot;
      });
    }, CART_SYNC_DEBOUNCE_MS);
    return () => {
      if (persistRequestTimer.current) {
        clearTimeout(persistRequestTimer.current);
      }
    };
  }, [cookingRequest, uid]);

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
      const pendingRequest = latestRequestRef.current;
      if (pendingRequest !== lastPersistedRequestRef.current) {
        saveCookingRequest(latestUidRef.current, pendingRequest)
          .then(() => {
            lastPersistedRequestRef.current = pendingRequest;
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
    setQuantities((current) => {
      const currentQty = current[itemId] ?? 0;
      const next = clampQuantity(currentQty + delta);
      const existed = Object.prototype.hasOwnProperty.call(current, itemId);
      if (!existed) {
        if (next === 0) {
          return current;
        }
        return { [itemId]: next, ...current };
      }
      if (next === 0) {
        const { [itemId]: _previous, ...rest } = current;
        return rest;
      }
      if (next === currentQty) {
        return current;
      }
      const updated: CartQuantities = {};
      for (const key of Object.keys(current)) {
        updated[key] = key === itemId ? next : (current[key] ?? 0);
      }
      return updated;
    });
  }, []);

  const setCookingRequest = useCallback((text: string) => {
    setCookingRequestState(text.trim());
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

  const uidRef = useRef(uid);
  uidRef.current = uid;
  const cookingRequestRef = useRef(cookingRequest);
  cookingRequestRef.current = cookingRequest;
  const hydratedRef = useRef(hydrated);
  hydratedRef.current = hydrated;

  const refreshFromStorage = useCallback(async () => {
    if (!hydratedRef.current) {
      return;
    }
    const currentUid = uidRef.current;
    const [loaded, loadedRequest] = await Promise.all([
      loadCartQuantities(currentUid),
      loadCookingRequest(currentUid),
    ]);
    if (currentUid !== uidRef.current) {
      return;
    }
    const snapshot = JSON.stringify(loaded);
    if (snapshot !== lastPersistedRef.current) {
      lastPersistedRef.current = snapshot;
      setQuantities(loaded);
    }
    if (loadedRequest !== lastPersistedRequestRef.current) {
      lastPersistedRequestRef.current = loadedRequest;
      setCookingRequestState(loadedRequest);
    }
  }, []);

  const refreshFromServer = useCallback(async () => {
    const currentUid = uidRef.current;
    if (!hydratedRef.current || currentUid === null) {
      return;
    }
    try {
      const restored = await getCart();
      if (!restored || currentUid !== uidRef.current) {
        return;
      }
      const adopted = quantitiesFromServerCart(restored.items);
      const snapshot = JSON.stringify(adopted);
      lastSyncedRef.current = snapshot;
      lastPersistedRef.current = snapshot;
      setQuantities(adopted);
    } catch {
      return;
    }
  }, []);

  const refreshCart = useCallback(async () => {
    await refreshFromStorage();
    await refreshFromServer();
  }, [refreshFromStorage, refreshFromServer]);

  useEffect(() => {
    if (!hydrated) {
      return undefined;
    }
    return subscribeToCartStorage(uid, () => {
      void refreshFromStorage();
    });
  }, [hydrated, uid, refreshFromStorage]);

  useEffect(() => {
    if (!hydrated) {
      return undefined;
    }
    if (Platform.OS === 'web') {
      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          void refreshCart();
        }
      };
      const handleFocus = () => {
        void refreshCart();
      };
      window.addEventListener('focus', handleFocus);
      document.addEventListener('visibilitychange', handleVisibility);
      return () => {
        window.removeEventListener('focus', handleFocus);
        document.removeEventListener('visibilitychange', handleVisibility);
      };
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshCart();
      }
    });
    return () => {
      subscription.remove();
    };
  }, [hydrated, refreshCart]);

  const increment = useCallback(
    (itemId: string, minQuantity?: number, maxQuantity?: number) => {
      const currentQty = quantitiesRef.current[itemId] ?? 0;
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
    setQuantities((current) => {
      lastRemoved.current = { itemId, qty: current[itemId] ?? 0 };
      const next = { ...current };
      delete next[itemId];
      return next;
    });

    removeCartItemLocally()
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

  const replace = useCallback((next: CartQuantities) => {
    const sanitized: CartQuantities = {};
    for (const [itemId, qty] of Object.entries(next)) {
      const clamped = clampQuantity(qty);
      if (itemId.length > 0 && clamped > 0) {
        sanitized[itemId] = clamped;
      }
    }
    setQuantities(sanitized);
  }, []);

  const hasItems = useMemo(
    () => Object.values(quantities).some((qty) => qty > 0),
    [quantities],
  );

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
      cookingRequest,
      setCookingRequest,
      hasItems,
      hydrated,
      increment,
      decrement: (itemId, minQuantity?: number) => {
        const currentQty = quantitiesRef.current[itemId] ?? 0;
        if (
          typeof minQuantity === 'number' &&
          minQuantity > 1 &&
          currentQty <= minQuantity
        ) {
          remove(itemId);
          return;
        }
        mutate(itemId, -1);
      },
      remove,
      replace,
      adjustMinQuantities,
      reset: () => {
        setQuantities({});
        setCookingRequestState('');
      },
      errorKey,
      dismissError: () => setErrorKey(null),
    }),
    [
      quantities,
      cookingRequest,
      setCookingRequest,
      hasItems,
      hydrated,
      increment,
      mutate,
      remove,
      replace,
      adjustMinQuantities,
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
