import { Platform } from 'react-native';

import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { REMOTE_POLL_INTERVAL_MS } from '../../menu/services/menuStorage';
import type { OrderCounts, OrderSummary, StatusTab } from '../types';

export interface SubscribeToOrderListConfig {
  handler: () => void;
  getAuthToken: () => Promise<string | null>;

  view?: StatusTab;
  storageKey: string;
  load: () => Promise<OrderSummary[] | null>;
  save: (orders: OrderSummary[], counts?: OrderCounts | null) => Promise<void>;
  fetchAndCache: (
    authToken: string,
    view?: StatusTab,
  ) => Promise<OrderSummary[] | null>;
  warnSnapshotFailedOnce: () => void;

  sseSupported: () => boolean;
  subscribeSnapshot: (
    onOrders: (orders: OrderSummary[]) => void,
    onError: () => void,
    includeRefundStatuses: boolean,
  ) => () => void;
  subscribeSse: (
    onOrders: (orders: OrderSummary[], counts?: OrderCounts) => void,
    onError: () => void,
    getAuthToken: () => Promise<string | null>,
    view?: StatusTab,
  ) => () => void;

  requireUid?: () => string | null;

  includeRefundStatuses?: boolean;
}

export function subscribeToOrderList({
  handler,
  getAuthToken,
  view,
  storageKey,
  load,
  save,
  fetchAndCache,
  warnSnapshotFailedOnce,
  sseSupported,
  subscribeSnapshot,
  subscribeSse,
  requireUid,
  includeRefundStatuses = false,
}: SubscribeToOrderListConfig): () => void {
  const unsubscribers: Array<() => void> = [];

  if (Platform.OS === 'web') {
    const listener = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) {
        handler();
      }
    };
    window.addEventListener('storage', listener);
    unsubscribers.push(() => window.removeEventListener('storage', listener));
  }

  function startPolling(): () => void {
    let stopped = false;
    const timer = setInterval(() => {
      void (async () => {
        const authToken = await getAuthToken();
        if (!authToken) {
          return;
        }
        const previous = await load();
        const remote = await fetchAndCache(authToken, view);
        if (!stopped && remote !== null && remote !== previous) {
          handler();
        }
      })();
    }, REMOTE_POLL_INTERVAL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }

  let stopPolling: (() => void) | null = null;

  if (!remoteSyncEnabled()) {
    return () => {
      stopPolling?.();
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }

  const uid = Platform.OS === 'web' && requireUid ? requireUid() : null;
  const snapshotAllowed =
    Platform.OS === 'web' && (requireUid === undefined || uid !== null);

  if (snapshotAllowed) {
    try {
      unsubscribers.push(
        subscribeSnapshot(
          (orders) => {
            void save(orders, null).then(handler);
          },
          () => {
            warnSnapshotFailedOnce();
          },
          includeRefundStatuses,
        ),
      );
    } catch {
      warnSnapshotFailedOnce();
    }
  } else if (sseSupported()) {
    let fellBack = false;
    const startFallbackPolling = () => {
      if (!fellBack) {
        fellBack = true;
        stopPolling = startPolling();
      }
    };
    try {
      unsubscribers.push(
        subscribeSse(
          (orders, counts) => {
            void save(orders, counts ?? null).then(handler);
          },
          startFallbackPolling,
          getAuthToken,
          view,
        ),
      );
    } catch {
      startFallbackPolling();
    }
  } else {
    stopPolling = startPolling();
  }

  return () => {
    stopPolling?.();
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
}
