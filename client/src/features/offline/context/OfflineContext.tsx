import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { useConnectivity } from '../hooks/useConnectivity';
import { checkReachability } from '../services/reachability';
import type { OfflineState } from '../types';

const OfflineContext = createContext<OfflineState | undefined>(undefined);

export function OfflineProvider({ children }: { children: ReactNode }) {
  const { isOffline, forceOnline } = useConnectivity();
  const [isChecking, setIsChecking] = useState(false);

  const retry = useCallback(async () => {
    if (isChecking) {
      return;
    }
    setIsChecking(true);
    try {
      const online = await checkReachability();
      if (online) {
        forceOnline();
      }
    } finally {
      setIsChecking(false);
    }
  }, [isChecking, forceOnline]);

  return (
    <OfflineContext.Provider value={{ isOffline, isChecking, retry }}>
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline(): OfflineState {
  const state = useContext(OfflineContext);
  if (!state) {
    throw new Error('useOffline must be used within an OfflineProvider');
  }
  return state;
}
