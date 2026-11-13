import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import { useSession } from '../../features/auth/context/SessionContext';
import { fetchFeatureFlags, type FeatureFlags } from './featureFlagsApi';
import {
  DEFAULT_FEATURE_FLAGS,
  loadFeatureFlags,
  saveFeatureFlags,
} from './featureFlagsStorage';

export interface FeatureFlagsState {
  flags: FeatureFlags;
  isLoading: boolean;
  refresh: () => void;
}

const FeatureFlagsContext = createContext<FeatureFlagsState | undefined>(
  undefined,
);

export function FeatureFlagsProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const [flags, setFlags] = useState<FeatureFlags>(DEFAULT_FEATURE_FLAGS);
  const [isLoading, setIsLoading] = useState(true);
  const inFlightRef = useRef(false);

  const refresh = useCallback((): void => {
    if (inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;

    void (async () => {
      const token = session.uid ? await session.getIdToken() : null;
      if (!token) {
        return;
      }
      const response = await fetchFeatureFlags(token).catch(() => null);
      if (!response) {
        return;
      }
      const next: FeatureFlags = {
        refundFeature: response.flags?.refundFeature === true,
      };
      setFlags(next);
      await saveFeatureFlags(next);
    })().finally(() => {
      inFlightRef.current = false;
      setIsLoading(false);
    });
  }, [session.uid, session.getIdToken]);

  useEffect(() => {
    let cancelled = false;

    void loadFeatureFlags().then((cached) => {
      if (cancelled) {
        return;
      }
      if (cached) {
        setFlags(cached);
      }
      refresh();
    });

    return () => {
      cancelled = true;
    };
  }, [refresh]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  return (
    <FeatureFlagsContext.Provider value={{ flags, isLoading, refresh }}>
      {children}
    </FeatureFlagsContext.Provider>
  );
}

const OUTSIDE_PROVIDER: FeatureFlagsState = {
  flags: DEFAULT_FEATURE_FLAGS,
  isLoading: true,
  refresh: () => {},
};

export function useFeatureFlags(): FeatureFlagsState {
  return useContext(FeatureFlagsContext) ?? OUTSIDE_PROVIDER;
}
