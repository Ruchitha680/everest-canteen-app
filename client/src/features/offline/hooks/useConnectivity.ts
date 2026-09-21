import { useCallback, useEffect, useRef, useState } from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { onNetworkRequestFailed } from '../../../services/api/networkEvents';
import type { ConnectivitySnapshot } from '../types';

const OFFLINE_SETTLE_MS = 1500;

const INITIAL_SNAPSHOT: ConnectivitySnapshot = {
  isConnected: null,
  isInternetReachable: null,
};

function isRawOffline(state: NetInfoState): boolean {
  return state.isConnected === false || state.isInternetReachable === false;
}

export function useConnectivity() {
  const [isOffline, setIsOffline] = useState(false);
  const [isPending, setIsPending] = useState(true);
  const [snapshot, setSnapshot] = useState(INITIAL_SNAPSHOT);
  const settledTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const decidedInitialRef = useRef(false);

  const markDecided = useCallback(() => {
    decidedInitialRef.current = true;
    setIsPending(false);
  }, []);

  const markOnline = useCallback(() => {
    if (settledTimerRef.current !== undefined) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = undefined;
    }
    markDecided();
    setIsOffline(false);
  }, [markDecided]);

  const markOffline = useCallback(() => {
    if (settledTimerRef.current !== undefined) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = undefined;
    }
    markDecided();
    setIsOffline(true);
  }, [markDecided]);

  const forceOnline = useCallback(() => {
    markOnline();
  }, [markOnline]);

  useEffect(() => {
    let isActive = true;

    const applySnapshot = (state: NetInfoState) => {
      if (!isActive) {
        return;
      }
      setSnapshot({
        isConnected: state.isConnected,
        isInternetReachable: state.isInternetReachable,
      });

      if (!decidedInitialRef.current) {
        decidedInitialRef.current = true;
        setIsPending(false);
        setIsOffline(isRawOffline(state));
        if (settledTimerRef.current !== undefined) {
          clearTimeout(settledTimerRef.current);
          settledTimerRef.current = undefined;
        }
        return;
      }

      if (!isRawOffline(state)) {
        if (settledTimerRef.current !== undefined) {
          clearTimeout(settledTimerRef.current);
          settledTimerRef.current = undefined;
        }
        setIsOffline(false);
        return;
      }

      if (settledTimerRef.current === undefined) {
        settledTimerRef.current = setTimeout(() => {
          settledTimerRef.current = undefined;
          setIsOffline(true);
        }, OFFLINE_SETTLE_MS);
      }
    };

    const unsubscribeNetInfo = NetInfo.addEventListener(applySnapshot);
    const unsubscribeNetworkEvents = onNetworkRequestFailed(markOffline);
    void NetInfo.fetch().then(applySnapshot);

    return () => {
      isActive = false;
      if (settledTimerRef.current !== undefined) {
        clearTimeout(settledTimerRef.current);
        settledTimerRef.current = undefined;
      }
      unsubscribeNetInfo();
      unsubscribeNetworkEvents();
    };
  }, [markOffline]);

  return { isOffline, isPending, snapshot, forceOnline };
}
