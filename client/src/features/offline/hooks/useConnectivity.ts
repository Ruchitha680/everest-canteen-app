import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { onNetworkRequestFailed } from '../../../services/api/networkEvents';
import {
  classifyNetInfoState,
  configureReachability,
  verifyOnline,
} from '../services/reachability';
import type { ConnectivitySnapshot } from '../types';

const OFFLINE_SETTLE_MS = 1500;
const RESUME_GRACE_MS = 2500;
const REFRESH_COALESCE_MS = 1000;

const INITIAL_SNAPSHOT: ConnectivitySnapshot = {
  isConnected: null,
  isInternetReachable: null,
};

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
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const graceUntilRef = useRef(0);
  const verifyRunRef = useRef(0);
  const verifyInFlightRef = useRef(false);
  const isOfflineRef = useRef(false);

  const setOfflineState = useCallback((value: boolean) => {
    isOfflineRef.current = value;
    setIsOffline(value);
  }, []);

  const clearPendingWork = useCallback(() => {
    if (settledTimerRef.current !== undefined) {
      clearTimeout(settledTimerRef.current);
      settledTimerRef.current = undefined;
    }
    if (refreshTimerRef.current !== undefined) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = undefined;
    }

    verifyRunRef.current += 1;
    verifyInFlightRef.current = false;
  }, []);

  const markOnline = useCallback(() => {
    clearPendingWork();
    setIsPending(false);
    setOfflineState(false);
  }, [clearPendingWork, setOfflineState]);

  const forceOnline = useCallback(() => {
    clearPendingWork();
    if (graceTimerRef.current !== undefined) {
      clearTimeout(graceTimerRef.current);
      graceTimerRef.current = undefined;
    }
    graceUntilRef.current = 0;
    setIsPending(false);
    setOfflineState(false);
  }, [clearPendingWork, setOfflineState]);

  useEffect(() => {
    let isActive = true;

    const clearSettled = () => {
      if (settledTimerRef.current !== undefined) {
        clearTimeout(settledTimerRef.current);
        settledTimerRef.current = undefined;
      }
    };

    const runVerification = () => {
      const run = verifyRunRef.current + 1;
      verifyRunRef.current = run;
      verifyInFlightRef.current = true;

      void verifyOnline()
        .then((online) => {
          if (!isActive || verifyRunRef.current !== run) {
            return;
          }
          verifyInFlightRef.current = false;
          setIsPending(false);
          setOfflineState(!online);
        })
        .catch(() => {
          if (!isActive || verifyRunRef.current !== run) {
            return;
          }
          verifyInFlightRef.current = false;
          if (!isOfflineRef.current) {
            setIsPending(false);
          }
        });
    };

    const scheduleVerification = () => {
      if (settledTimerRef.current !== undefined || verifyInFlightRef.current) {
        return;
      }
      settledTimerRef.current = setTimeout(() => {
        settledTimerRef.current = undefined;
        runVerification();
      }, OFFLINE_SETTLE_MS);
    };

    const applySnapshot = (state: NetInfoState) => {
      if (!isActive) {
        return;
      }
      setSnapshot({
        isConnected: state.isConnected,
        isInternetReachable: state.isInternetReachable,
      });

      const verdict = classifyNetInfoState(state);

      if (verdict === 'online') {
        markOnline();
        return;
      }

      if (
        verdict === 'offline' &&
        Date.now() < graceUntilRef.current &&
        !isOfflineRef.current
      ) {
        markOnline();
        return;
      }

      scheduleVerification();
    };

    const beginGrace = () => {
      graceUntilRef.current = Date.now() + RESUME_GRACE_MS;
      clearSettled();
      verifyRunRef.current += 1;
      verifyInFlightRef.current = false;
      if (!isOfflineRef.current) {
        setOfflineState(false);
      }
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
      if (refreshTimerRef.current !== undefined) {
        return;
      }
      refreshTimerRef.current = setTimeout(() => {
        refreshTimerRef.current = undefined;
        void NetInfo.refresh().then(applySnapshot);
      }, REFRESH_COALESCE_MS);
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
      if (refreshTimerRef.current !== undefined) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = undefined;
      }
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
  }, [markOnline]);

  return { isOffline, isPending, snapshot, forceOnline };
}
