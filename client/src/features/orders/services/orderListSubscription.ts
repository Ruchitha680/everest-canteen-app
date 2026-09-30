import { Platform } from 'react-native';

import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { REMOTE_POLL_INTERVAL_MS } from '../../menu/services/menuStorage';
import type { OrderSummary } from '../types';

export interface SubscribeToOrderListConfig {
  /** Called whenever the cached list may have changed. */
  handler: () => void;
  getAuthToken: () => Promise<string | null>;

  /** AsyncStorage key this list is cached under. */
  storageKey: string;
  load: () => Promise<OrderSummary[] | null>;
  save: (orders: OrderSummary[]) => Promise<void>;
  /** Fetches the authoritative list and rewrites the cache; `null` on failure. */
  fetchAndCache: (authToken: string) => Promise<OrderSummary[] | null>;
  /** Records a one-off warning. Injected so each list keeps its own latch. */
  warnSnapshotFailedOnce: () => void;

  /** Whether the native SSE channel is available. */
  sseSupported: () => boolean;
  /** Web realtime snapshot. */
  subscribeSnapshot: (
    onOrders: (orders: OrderSummary[]) => void,
    onError: () => void,
    includeRefundStatuses: boolean,
  ) => () => void;
  /** Native SSE stream. */
  subscribeSse: (
    onOrders: (orders: OrderSummary[]) => void,
    onError: () => void,
    getAuthToken: () => Promise<string | null>,
  ) => () => void;

  /**
   * When provided, the snapshot is scoped to this uid and is only attempted on
   * web. Omit it for lists that Firestore authorises some other way (a chef
   * queue, for instance). A returned `null` means "not available right now" and
   * falls back to polling — that is distinct from omitting the callback.
   */
  requireUid?: () => string | null;

  /**
   * Widens the snapshot to cancelled/refunding orders. Only meaningful for the
   * web snapshot; the SSE and polling paths have never honoured it.
   */
  includeRefundStatuses?: boolean;
}

/**
 * Subscribes an order list to remote changes, keeping the local cache current
 * and firing `handler` when it does.
 *
 * Channel selection: web uses a Firestore snapshot, native uses SSE, and
 * anything that cannot stream falls back to polling the REST endpoint every
 * {@link REMOTE_POLL_INTERVAL_MS}. A snapshot that throws degrades to a warning
 * without starting a poller; a snapshot that reports an *error* likewise does
 * not, so a broken realtime path never silently doubles up on request volume.
 *
 * Returns an unsubscribe function. Polling is stopped before the realtime
 * channels are torn down, and the poller's in-flight write is allowed to
 * finish so the cache stays warm for the next mount.
 */
export function subscribeToOrderList({
  handler,
  getAuthToken,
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
        const remote = await fetchAndCache(authToken);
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

  // With remote sync off there is no remote channel at all, and in particular
  // no polling: the list stays whatever the cache holds.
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
            void save(orders).then(handler);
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
          (orders) => {
            void save(orders).then(handler);
          },
          startFallbackPolling,
          getAuthToken,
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
