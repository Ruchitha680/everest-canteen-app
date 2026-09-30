import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderSummary } from '../types';
import { setCachedOrderStatus } from './cachedOrderStatus';
import { subscribeToOrderList } from './orderListSubscription';
import { isOrderSummary } from './orderSummaryGuard';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { listOrders } from './ordersApi';
import {
  realtimeUserOrdersSSESupported,
  subscribeRemoteUserOrders,
  subscribeRemoteUserOrdersSSE,
} from './orderRealtime';

export const USER_ORDERS_STORAGE_KEY = 'orders.user.v1';

let warnedSnapshotFailed = false;

/**
 * The signed-in user's uid, or `null` when Firebase is unavailable or nobody is
 * signed in. A null uid means the Firestore snapshot cannot be scoped, so the
 * subscription falls back to polling rather than subscribing unfiltered.
 */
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

export async function saveUserOrders(orders: OrderSummary[]): Promise<void> {
  try {
    await AsyncStorage.setItem(USER_ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {}
}

export async function clearUserOrders(): Promise<void> {
  try {
    await AsyncStorage.removeItem(USER_ORDERS_STORAGE_KEY);
  } catch {}
}

export async function fetchAndCacheRemoteUserOrders(
  authToken: string,
): Promise<OrderSummary[] | null> {
  try {
    const result = await listOrders(authToken);
    await saveUserOrders(result.orders);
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
): () => void {
  return subscribeToOrderList({
    handler,
    getAuthToken,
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
