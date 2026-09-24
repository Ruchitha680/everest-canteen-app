import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { onNetworkRequestFailed } from '../../../services/api/networkEvents';
import { configureReachability } from '../services/reachability';
import type { ConnectivitySnapshot } from '../types';

const OFFLINE_SETTLE_MS = 1500;
const RESUME_GRACE_MS = 2500;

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
  const graceTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const graceUntilRef = useRef(0);
  const decidedInitialRef = useRef(false);

  const forceOnline = useCallback(() => {
    if (settledTimerRef.current !== undefined) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = undefined;
    }
    decidedInitialRef.current = true;
    setIsPending(false);
    setIsOffline(false);
  }, []);

  useEffect(() => {
    let isActive = true;

    const clearSettled = () => {
      if (settledTimerRef.current !== undefined) {
        clearTimeout(settledTimerRef.current);
        settledTimerRef.current = undefined;
      }
    };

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
        setIsOffline(
          isRawOffline(state) && Date.now() >= graceUntilRef.current,
        );
        clearSettled();
        return;
      }

      if (!isRawOffline(state)) {
        clearSettled();
        setIsOffline(false);
        return;
      }

      if (Date.now() < graceUntilRef.current) {
        // Transient reading right after resuming the app: stay optimistic and
        // let the post-grace re-check decide.
        return;
      }

      if (settledTimerRef.current === undefined) {
        settledTimerRef.current = setTimeout(() => {
          settledTimerRef.current = undefined;
          setIsOffline(true);
        }, OFFLINE_SETTLE_MS);
      }
    };

    const beginGrace = () => {
      graceUntilRef.current = Date.now() + RESUME_GRACE_MS;
      clearSettled();
      setIsOffline(false);
      if (graceTimerRef.current !== undefined) {
        clearTimeout(graceTimerRef.current);
        graceTimerRef.current = undefined;
      }
      void NetInfo.refresh().then(applySnapshot);
      graceTimerRef.current = setTimeout(() => {
        graceTimerRef.current = undefined;
        graceUntilRef.current = 0;
        if (isActive) {
          void NetInfo.refresh().then(applySnapshot);
        }
      }, RESUME_GRACE_MS);
    };

    configureReachability();
    const unsubscribeNetInfo = NetInfo.addEventListener(applySnapshot);
    const unsubscribeNetworkEvents = onNetworkRequestFailed(() => {
      void NetInfo.refresh().then(applySnapshot);
    });

    const isWeb = Platform.OS === 'web';
    let appStateSubscription:
      ReturnType<typeof AppState.addEventListener> | undefined;
    if (!isWeb) {
      appStateSubscription = AppState.addEventListener(
        'change',
        (next: AppStateStatus) => {
          if (next === 'active') {
            beginGrace();
          }
        },
      );
    }

    let onWebVisibility: (() => void) | undefined;
    if (isWeb && typeof document !== 'undefined') {
      onWebVisibility = () => {
        if (document.visibilityState === 'visible') {
          beginGrace();
        }
      };
      document.addEventListener('visibilitychange', onWebVisibility);
    }

    void NetInfo.fetch().then(applySnapshot);

    return () => {
      isActive = false;
      clearSettled();
      if (graceTimerRef.current !== undefined) {
        clearTimeout(graceTimerRef.current);
        graceTimerRef.current = undefined;
      }
      unsubscribeNetInfo();
      unsubscribeNetworkEvents();
      appStateSubscription?.remove();
      if (isWeb && onWebVisibility !== undefined) {
        document.removeEventListener('visibilitychange', onWebVisibility);
      }
    };
  }, []);

  return { isOffline, isPending, snapshot, forceOnline };
}
