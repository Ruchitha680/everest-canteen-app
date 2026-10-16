import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderSummary } from '../../orders/types';
import { setCachedOrderStatus } from '../../orders/services/cachedOrderStatus';
import { subscribeToOrderList } from '../../orders/services/orderListSubscription';
import { isOrderSummary } from '../../orders/services/orderSummaryGuard';
import { logger } from '../../../utils/logger';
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
  logger.warn(
    'Kitchen queue snapshot failed: showing the cached queue. ' +
      'Live order updates may be stale until the connection recovers.',
  );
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
  } catch (error) {
    logger.warn(
      `Kitchen queue write failed for "${KITCHEN_QUEUE_STORAGE_KEY}"`,
      error,
    );
  }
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

export async function optimisticallySetOrderStatus(
  orderId: string,
  status: OrderSummary['status'],
): Promise<void> {
  await setCachedOrderStatus(
    loadKitchenQueue,
    saveKitchenQueue,
    orderId,
    status,
  );
}

export function subscribeToKitchenQueue(
  handler: () => void,
  getAuthToken: () => Promise<string | null>,
  includeRefundStatuses = false,
): () => void {
  return subscribeToOrderList({
    handler,
    getAuthToken,
    storageKey: KITCHEN_QUEUE_STORAGE_KEY,
    load: loadKitchenQueue,
    save: saveKitchenQueue,
    fetchAndCache: fetchAndCacheRemoteKitchenQueue,
    warnSnapshotFailedOnce,
    sseSupported: realtimeKitchenSSESupported,
    includeRefundStatuses,
    subscribeSnapshot: (onOrders, onError, statuses) =>
      subscribeRemotePendingOrders(onOrders, onError, statuses),
    subscribeSse: subscribeRemotePendingOrdersSSE,
  });
}
