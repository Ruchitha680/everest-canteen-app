import { Platform } from 'react-native';

import { remoteSyncEnabled } from '../../menu/services/menuApi';
import {
  REALTIME_INITIAL_TIMEOUT_MS,
  subscribeWithRealtimeRecovery,
} from '../../../services/realtimeRecovery';
import type { OrderCounts, OrderSummary } from '../types';

export interface SubscribeToOrderListConfig {
  handler: () => void;
  storageKey: string;
  save: (orders: OrderSummary[], counts?: OrderCounts | null) => Promise<void>;
  warnSnapshotFailedOnce: () => void;
  subscribeSnapshot: (
    onOrders: (orders: OrderSummary[]) => void,
    onError: () => void,
    includeRefundStatuses: boolean,
  ) => () => void;
  fallbackRefresh?: () => Promise<OrderSummary[] | null>;
  requireUid?: () => string | null;
  includeRefundStatuses?: boolean;
}

export function subscribeToOrderList({
  handler,
  storageKey,
  save,
  warnSnapshotFailedOnce,
  subscribeSnapshot,
  fallbackRefresh,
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

  const cleanup = (): void => {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };

  if (!remoteSyncEnabled()) {
    return cleanup;
  }

  if (requireUid && requireUid() === null) {
    return cleanup;
  }

  try {
    unsubscribers.push(
      subscribeWithRealtimeRecovery<OrderSummary[]>({
        subscribe: (onOrders, onError) =>
          subscribeSnapshot(onOrders, onError, includeRefundStatuses),
        refresh: fallbackRefresh,
        onValue: (orders, source) => {
          if (source === 'fallback') {
            warnSnapshotFailedOnce();
          }
          void save(orders).then(handler);
        },
        onError: warnSnapshotFailedOnce,
        initialTimeoutMs: fallbackRefresh
          ? REALTIME_INITIAL_TIMEOUT_MS
          : undefined,
      }),
    );
  } catch {
    warnSnapshotFailedOnce();
  }

  return cleanup;
}
