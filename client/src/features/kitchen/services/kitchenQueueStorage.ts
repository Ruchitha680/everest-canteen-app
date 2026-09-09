import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderSummary } from '../../orders/types';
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

/**
 * Persistence + sync for the chef's pending queue, mirroring the shared
 * machinery in canteenStatusStorage.ts: an AsyncStorage cache for instant
 * paint and offline tolerance, a Firestore snapshot channel on web, and an
 * authenticated API poll fallback everywhere else.
 */

function isOrderSummary(value: unknown): value is OrderSummary {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.orderId === 'string' &&
    typeof record.uid === 'string' &&
    (record.status === 'Confirmed' || record.status === 'Done') &&
    typeof record.createdAt === 'string' &&
    Array.isArray(record.items) &&
    typeof record.amountPaise === 'number' &&
    record.currency === 'INR'
  );
}

/** Loads the cached queue; null when nothing valid is stored yet. */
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

/** Persists the queue; failures are non-fatal like the other caches. */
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

export function subscribeToKitchenQueue(
  handler: () => void,
  getAuthToken: () => Promise<string | null>,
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
            // Snapshot failed (network/rules): keep the known queue on screen.
            // A timer HTTP poll here would flood the web network tab, so we
            // rely on focus/mount refetches instead.
            () => {
              warnSnapshotFailedOnce();
            },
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
            // SSE failed (network/server down): degrade to the 2-second poll
            // so new/confirmed orders still reach the chef's queue.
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
