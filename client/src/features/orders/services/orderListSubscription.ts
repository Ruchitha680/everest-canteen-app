import { Platform } from 'react-native';

import { remoteSyncEnabled } from '../../menu/services/menuApi';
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
  requireUid?: () => string | null;
  includeRefundStatuses?: boolean;
}

export function subscribeToOrderList({
  handler,
  storageKey,
  save,
  warnSnapshotFailedOnce,
  subscribeSnapshot,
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

  return cleanup;
}
