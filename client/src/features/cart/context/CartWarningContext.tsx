import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export interface RemovalEntry {
  id: string;
  name: string;
}

interface CartWarningContextValue {
  pendingRemovals: RemovalEntry[];
  recordRemoval: (id: string, name: string) => void;
  consumeRemovals: () => RemovalEntry[];
}

const CartWarningContext = createContext<CartWarningContextValue | undefined>(
  undefined,
);

export function CartWarningProvider({ children }: { children: ReactNode }) {
  const [pendingRemovals, setPendingRemovals] = useState<RemovalEntry[]>([]);
  const entriesRef = useRef<RemovalEntry[]>([]);

  const recordRemoval = useCallback((id: string, name: string) => {
    entriesRef.current.push({ id, name });
    setPendingRemovals([...entriesRef.current]);
  }, []);

  const consumeRemovals = useCallback(() => {
    const entries = entriesRef.current.splice(0);
    setPendingRemovals([]);
    return entries;
  }, []);

  const value = useMemo<CartWarningContextValue>(
    () => ({ pendingRemovals, recordRemoval, consumeRemovals }),
    [pendingRemovals, recordRemoval, consumeRemovals],
  );

  return (
    <CartWarningContext.Provider value={value}>
      {children}
    </CartWarningContext.Provider>
  );
}

export function useCartWarning(): CartWarningContextValue {
  const value = useContext(CartWarningContext);
  if (!value) {
    throw new Error('useCartWarning must be used inside a CartWarningProvider');
  }
  return value;
}
