import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderCounts, OrderSummary } from '../types';
import { setCachedOrderStatus } from './cachedOrderStatus';
import { subscribeToOrderList } from './orderListSubscription';
import { isOrderCounts, isOrderSummary } from './orderSummaryGuard';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { logger } from '../../../utils/logger';
import { subscribeRemoteUserOrders } from './orderRealtime';
import { listOrders } from './ordersApi';

export const USER_ORDERS_STORAGE_KEY = 'orders.user.v1';
export const USER_ORDER_COUNTS_STORAGE_KEY = 'orders.user.v1.counts';
export const USER_ORDERS_UID_STORAGE_KEY = 'orders.user.v1.uid';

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

async function ensureUserOrdersScope(): Promise<string | null> {
  const uid = readUid();
  if (uid === null) {
    return null;
  }

  try {
    const marker = await AsyncStorage.getItem(USER_ORDERS_UID_STORAGE_KEY);
    if (marker === uid) {
      return uid;
    }
    if (marker !== null) {
      await AsyncStorage.removeItem(USER_ORDERS_STORAGE_KEY);
      await AsyncStorage.removeItem(USER_ORDER_COUNTS_STORAGE_KEY);
    }
    await AsyncStorage.setItem(USER_ORDERS_UID_STORAGE_KEY, uid);
  } catch (error) {
    logger.warn(
      `Orders cache scope check failed for "${USER_ORDERS_UID_STORAGE_KEY}"`,
      error,
    );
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
  if ((await ensureUserOrdersScope()) === null) {
    return null;
  }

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
  if ((await ensureUserOrdersScope()) === null) {
    return null;
  }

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
  if ((await ensureUserOrdersScope()) === null) {
    return;
  }

  try {
    await AsyncStorage.setItem(USER_ORDERS_STORAGE_KEY, JSON.stringify(orders));
    if (counts === undefined) {
      return;
    }
    if (counts === null) {
      // Preserve existing counts when snapshot/list updates don't include them
      // to avoid wiping totals due to partial realtime payloads.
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
    await AsyncStorage.removeItem(USER_ORDERS_UID_STORAGE_KEY);
  } catch (error) {
    logger.warn(`Orders clear failed for "${USER_ORDERS_STORAGE_KEY}"`, error);
  }
}

export async function optimisticallySetUserOrderStatus(
  orderId: string,
  status: OrderSummary['status'],
): Promise<void> {
  await setCachedOrderStatus(loadUserOrders, saveUserOrders, orderId, status);
}

export function subscribeToUserOrders(handler: () => void): () => void {
  return subscribeToOrderList({
    handler,
    storageKey: USER_ORDERS_STORAGE_KEY,
    save: saveUserOrders,
    warnSnapshotFailedOnce,
    requireUid: readUid,
    fallbackRefresh: async () => {
      const user = getFirebaseAuth().currentUser;
      if (!user) {
        return null;
      }
      try {
        return (await listOrders(await user.getIdToken())).orders;
      } catch {
        return null;
      }
    },
    subscribeSnapshot: (onOrders, onError) =>
      subscribeRemoteUserOrders(readUidOrThrow(), onOrders, onError),
  });
}
