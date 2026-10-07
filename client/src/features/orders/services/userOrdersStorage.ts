import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderCounts, OrderSummary, StatusTab } from '../types';
import { setCachedOrderStatus } from './cachedOrderStatus';
import { subscribeToOrderList } from './orderListSubscription';
import { isOrderCounts, isOrderSummary } from './orderSummaryGuard';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { logger } from '../../../utils/logger';
import { listOrders } from './ordersApi';
import {
  realtimeUserOrdersSSESupported,
  subscribeRemoteUserOrders,
  subscribeRemoteUserOrdersSSE,
} from './orderRealtime';

export const USER_ORDERS_STORAGE_KEY = 'orders.user.v1';
export const USER_ORDER_COUNTS_STORAGE_KEY = 'orders.user.v1.counts';

let warnedSnapshotFailed = false;

function readUid(): string | null {
  try {
    return getFirebaseAuth().currentUser?.uid ?? null;
  } catch {
    return null;
  }
}

function readUidOrThrow(): string {
  const uid = readUid();
  if (uid === null) {
    throw new Error('Cannot scope the user orders snapshot without a uid');
  }
  return uid;
}

function warnSnapshotFailedOnce(): void {
  if (warnedSnapshotFailed) {
    return;
  }
  warnedSnapshotFailed = true;
  logger.warn(
    'Orders snapshot failed: showing the cached orders. ' +
      'Live order updates may be stale until the connection recovers.',
  );
}

export async function loadUserOrders(): Promise<OrderSummary[] | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_ORDERS_STORAGE_KEY);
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

export async function loadUserOrderCounts(): Promise<OrderCounts | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_ORDER_COUNTS_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return isOrderCounts(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function saveUserOrders(
  orders: OrderSummary[],
  counts?: OrderCounts | null,
): Promise<void> {
  try {
    await AsyncStorage.setItem(USER_ORDERS_STORAGE_KEY, JSON.stringify(orders));
    if (counts === undefined) {
      return;
    }
    if (counts === null) {
      try {
        await AsyncStorage.removeItem(USER_ORDER_COUNTS_STORAGE_KEY);
      } catch (error) {
        logger.warn(
          `Orders counts clear failed for "${USER_ORDER_COUNTS_STORAGE_KEY}"`,
          error,
        );
      }
      return;
    }
    try {
      await AsyncStorage.setItem(
        USER_ORDER_COUNTS_STORAGE_KEY,
        JSON.stringify(counts),
      );
    } catch (error) {
      logger.warn(
        `Orders counts write failed for "${USER_ORDER_COUNTS_STORAGE_KEY}"`,
        error,
      );
    }
  } catch (error) {
    logger.warn(`Orders write failed for "${USER_ORDERS_STORAGE_KEY}"`, error);
  }
>>>>>>> b2e7cb89 (chore: log local save failures for canteen status, kitchen queue and orders)
}

export async function clearUserOrders(): Promise<void> {
  try {
    await AsyncStorage.removeItem(USER_ORDERS_STORAGE_KEY);
    try {
      await AsyncStorage.removeItem(USER_ORDER_COUNTS_STORAGE_KEY);
    } catch (error) {
      logger.warn(
        `Orders counts clear failed for "${USER_ORDER_COUNTS_STORAGE_KEY}"`,
        error,
      );
    }
  } catch (error) {
    logger.warn(`Orders clear failed for "${USER_ORDERS_STORAGE_KEY}"`, error);
  }
}

export async function fetchAndCacheRemoteUserOrders(
  authToken: string,
  view?: StatusTab,
): Promise<OrderSummary[] | null> {
  try {
    const result = await listOrders(authToken, view);
    await saveUserOrders(result.orders, result.counts ?? null);
    return result.orders;
  } catch {
    return null;
  }
}

export async function optimisticallySetUserOrderStatus(
  orderId: string,
  status: OrderSummary['status'],
): Promise<void> {
  await setCachedOrderStatus(loadUserOrders, saveUserOrders, orderId, status);
}

export function subscribeToUserOrders(
  handler: () => void,
  getAuthToken: () => Promise<string | null>,
  view?: StatusTab,
): () => void {
  return subscribeToOrderList({
    handler,
    getAuthToken,
    view,
    storageKey: USER_ORDERS_STORAGE_KEY,
    load: loadUserOrders,
    save: saveUserOrders,
    fetchAndCache: fetchAndCacheRemoteUserOrders,
    warnSnapshotFailedOnce,
    sseSupported: realtimeUserOrdersSSESupported,
    requireUid: readUid,
    subscribeSnapshot: (onOrders, onError) =>
      subscribeRemoteUserOrders(readUidOrThrow(), onOrders, onError),
    subscribeSse: subscribeRemoteUserOrdersSSE,
  });
}
