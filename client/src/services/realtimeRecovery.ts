export const REALTIME_FALLBACK_INTERVAL_MS = 30_000;
export const REALTIME_INITIAL_TIMEOUT_MS = 8_000;
const RETRY_BASE_INTERVAL_MS = 5_000;
const RETRY_MAX_INTERVAL_MS = 60_000;

export interface RealtimeRecoveryOptions<T> {
  subscribe: (onValue: (value: T) => void, onError: () => void) => () => void;
  refresh?: () => Promise<T | null>;
  onValue: (value: T, source: 'realtime' | 'fallback') => void;
  onError?: () => void;
  initialTimeoutMs?: number;
  fallbackIntervalMs?: number;
}

/** Keeps a live listener primary, with slow HTTP refreshes and reconnect backoff on failure. */
export function subscribeWithRealtimeRecovery<T>({
  subscribe,
  refresh,
  onValue,
  onError,
  initialTimeoutMs,
  fallbackIntervalMs = REALTIME_FALLBACK_INTERVAL_MS,
}: RealtimeRecoveryOptions<T>): () => void {
  let stopped = false;
  let recovering = false;
  let refreshing = false;
  let generation = 0;
  let retryIntervalMs = RETRY_BASE_INTERVAL_MS;
  let stopListener: (() => void) | null = null;
  let initialTimer: ReturnType<typeof setTimeout> | null = null;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const clearRecoveryTimers = (): void => {
    if (initialTimer !== null) clearTimeout(initialTimer);
    if (fallbackTimer !== null) clearTimeout(fallbackTimer);
    if (retryTimer !== null) clearTimeout(retryTimer);
    initialTimer = null;
    fallbackTimer = null;
    retryTimer = null;
  };

  const stopCurrentListener = (): void => {
    generation += 1;
    const unsubscribe = stopListener;
    stopListener = null;
    unsubscribe?.();
  };

  const scheduleFallback = (): void => {
    if (stopped || !recovering || !refresh || fallbackTimer !== null) {
      return;
    }
    fallbackTimer = setTimeout(() => {
      fallbackTimer = null;
      void refreshFallback();
    }, fallbackIntervalMs);
  };

  const refreshFallback = async (): Promise<void> => {
    if (stopped || !recovering || !refresh || refreshing) {
      return;
    }
    refreshing = true;
    try {
      const value = await refresh();
      if (!stopped && recovering && value !== null) {
        onValue(value, 'fallback');
      }
    } catch {
      // Retain cached data and retry over HTTP at the fallback interval.
    } finally {
      refreshing = false;
      scheduleFallback();
    }
  };

  const scheduleReconnect = (): void => {
    if (stopped || !recovering || retryTimer !== null) {
      return;
    }
    const delay = retryIntervalMs;
    retryIntervalMs = Math.min(retryIntervalMs * 2, RETRY_MAX_INTERVAL_MS);
    retryTimer = setTimeout(() => {
      retryTimer = null;
      connect();
      scheduleReconnect();
    }, delay);
  };

  const beginRecovery = (reportError: boolean): void => {
    if (stopped) return;
    if (initialTimer !== null) {
      clearTimeout(initialTimer);
      initialTimer = null;
    }
    if (reportError) onError?.();
    if (recovering) return;
    recovering = true;
    void refreshFallback();
    scheduleFallback();
    scheduleReconnect();
  };

  function connect(): void {
    if (stopped) return;
    stopCurrentListener();
    const currentGeneration = generation;
    try {
      const unsubscribe = subscribe(
        (value) => {
          if (stopped || currentGeneration !== generation) return;
          recovering = false;
          retryIntervalMs = RETRY_BASE_INTERVAL_MS;
          clearRecoveryTimers();
          onValue(value, 'realtime');
        },
        () => {
          if (stopped || currentGeneration !== generation) return;
          stopCurrentListener();
          beginRecovery(true);
        },
      );
      if (currentGeneration === generation) {
        stopListener = unsubscribe;
      } else {
        unsubscribe();
      }
    } catch {
      if (currentGeneration === generation) {
        beginRecovery(true);
      }
    }
  }

  connect();
  if (initialTimeoutMs !== undefined) {
    initialTimer = setTimeout(() => {
      initialTimer = null;
      if (recovering) return;
      recovering = true;
      void refreshFallback();
      scheduleFallback();
      scheduleReconnect();
    }, initialTimeoutMs);
  }

  return () => {
    stopped = true;
    recovering = false;
    clearRecoveryTimers();
    stopCurrentListener();
  };
}
