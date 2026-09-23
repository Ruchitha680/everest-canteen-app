import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';

interface PaymentLockValue {
  isLocked: boolean;
  lock: () => void;
  unlock: () => void;
}

const PaymentLockContext = createContext<PaymentLockValue | null>(null);

export function PaymentLockProvider({ children }: { children: ReactNode }) {
  const [isLocked, setIsLocked] = useState(false);

  const lock = useCallback(() => setIsLocked(true), []);
  const unlock = useCallback(() => setIsLocked(false), []);

  const value = useMemo<PaymentLockValue>(
    () => ({ isLocked, lock, unlock }),
    [isLocked, lock, unlock],
  );

  return (
    <PaymentLockContext.Provider value={value}>
      {children}
    </PaymentLockContext.Provider>
  );
}

export function usePaymentLock(): PaymentLockValue {
  const value = useContext(PaymentLockContext);
  if (!value) {
    throw new Error('usePaymentLock must be used inside a PaymentLockProvider');
  }
  return value;
}
