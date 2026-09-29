import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderSummary } from '../../orders/types';
import { isOrderSummary } from '../../orders/services/orderSummaryGuard';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { REMOTE_POLL_INTERVAL_MS } from '../../menu/services/menuStorage';
import { fetchPendingKitchenQueue } from './kitchenApi';
import {
  realtimeKitchenSSESupported,
  subscribeRemotePendingOrders,
  subscribeRemotePendingOrdersSSE,
} from './kitchenRealtime';

export const KITCHEN_QUEUE_STORAGE_KEY = 'kitchen.queue.v1';

let warnedSnapshotFailed = false;

function warnSnapshotFailedOnce(): void {
  if (warnedSnapshotFailed) {
    return;
  }
  warnedSnapshotFailed = true;
}

export async function loadKitchenQueue(): Promise<OrderSummary[] | null> {
  try {
    const raw = await AsyncStorage.getItem(KITCHEN_QUEUE_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return null;
    }
    const orders = parsed as unknown[];
    return orders.every(isOrderSummary) ? (parsed as OrderSummary[]) : null;
  } catch {
    return null;
  }
}

export async function saveKitchenQueue(orders: OrderSummary[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      KITCHEN_QUEUE_STORAGE_KEY,
      JSON.stringify(orders),
    );
  } catch {}
}

export async function fetchAndCacheRemoteKitchenQueue(
  authToken: string,
): Promise<OrderSummary[] | null> {
  try {
    const result = await fetchPendingKitchenQueue(authToken);
    await saveKitchenQueue(result.orders);
    return result.orders;
  } catch {
    return null;
  }
}

function compareDescending(a: OrderSummary, b: OrderSummary): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? 1 : -1;
  }
  return a.orderId < b.orderId ? 1 : a.orderId > b.orderId ? -1 : 0;
}

export async function optimisticallyRemoveOrder(
  orderId: string,
): Promise<OrderSummary | null> {
  const queue = await loadKitchenQueue();
  if (!queue) {
    return null;
  }
  const removed = queue.find((order) => order.orderId === orderId) ?? null;
  if (removed) {
    await saveKitchenQueue(queue.filter((order) => order.orderId !== orderId));
  }
  return removed;
}

export async function restoreOrder(order: OrderSummary): Promise<void> {
  const queue = (await loadKitchenQueue()) ?? [];
  if (queue.some((entry) => entry.orderId === order.orderId)) {
    return;
  }
  await saveKitchenQueue(
    [...queue, order].sort((a, b) => compareDescending(a, b)),
  );
}

export async function optimisticallySetOrderStatus(
  orderId: string,
  status: OrderSummary['status'],
): Promise<void> {
  const queue = await loadKitchenQueue();
  if (!queue) {
    return;
  }
  if (!queue.some((order) => order.orderId === orderId)) {
    return;
  }
  await saveKitchenQueue(
    queue.map((order) =>
      order.orderId === orderId ? { ...order, status } : order,
    ),
  );
}

export function subscribeToKitchenQueue(
  handler: () => void,
  getAuthToken: () => Promise<string | null>,
  includeRefundStatuses = false,
): () => void {
  const unsubscribers: Array<() => void> = [];

  if (Platform.OS === 'web') {
    const listener = (event: StorageEvent) => {
      if (event.key === KITCHEN_QUEUE_STORAGE_KEY || event.key === null) {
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
        const previous = await loadKitchenQueue();
        const remote = await fetchAndCacheRemoteKitchenQueue(authToken);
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

  if (remoteSyncEnabled()) {
    if (Platform.OS === 'web') {
      try {
        unsubscribers.push(
          subscribeRemotePendingOrders(
            (orders) => {
              void saveKitchenQueue(orders).then(handler);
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
    } else if (realtimeKitchenSSESupported()) {
      let fellBack = false;
      const startFallbackPolling = () => {
        if (!fellBack) {
          fellBack = true;
          stopPolling = startPolling();
        }
      };
      try {
        unsubscribers.push(
          subscribeRemotePendingOrdersSSE(
            (orders) => {
              void saveKitchenQueue(orders).then(handler);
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
  }

  return () => {
    stopPolling?.();
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
}
