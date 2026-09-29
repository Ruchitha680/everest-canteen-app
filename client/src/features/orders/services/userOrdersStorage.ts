import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { OrderSummary } from '../types';
import { isOrderSummary } from './orderSummaryGuard';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import { REMOTE_POLL_INTERVAL_MS } from '../../menu/services/menuStorage';
import { getFirebaseAuth } from '../../../services/firebase/firebase';
import { listOrders } from './ordersApi';
import {
  realtimeUserOrdersSSESupported,
  subscribeRemoteUserOrders,
  subscribeRemoteUserOrdersSSE,
} from './orderRealtime';

export const USER_ORDERS_STORAGE_KEY = 'orders.user.v1';

let warnedSnapshotFailed = false;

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
  const orders = await loadUserOrders();
  if (!orders || !orders.some((order) => order.orderId === orderId)) {
    return;
  }
  await saveUserOrders(
    orders.map((order) =>
      order.orderId === orderId ? { ...order, status } : order,
    ),
  );
}

export function subscribeToUserOrders(
  handler: () => void,
  getAuthToken: () => Promise<string | null>,
): () => void {
  const unsubscribers: Array<() => void> = [];

  if (Platform.OS === 'web') {
    const listener = (event: StorageEvent) => {
      if (event.key === USER_ORDERS_STORAGE_KEY || event.key === null) {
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
        const previous = await loadUserOrders();
        const remote = await fetchAndCacheRemoteUserOrders(authToken);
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

  function readUid(): string | null {
    try {
      return getFirebaseAuth().currentUser?.uid ?? null;
    } catch {
      return null;
    }
  }

  if (remoteSyncEnabled()) {
    const uid = Platform.OS === 'web' ? readUid() : null;
    if (Platform.OS === 'web' && uid) {
      try {
        unsubscribers.push(
          subscribeRemoteUserOrders(
            uid,
            (orders) => {
              void saveUserOrders(orders).then(handler);
            },
            () => {
              warnSnapshotFailedOnce();
            },
          ),
        );
      } catch {
        warnSnapshotFailedOnce();
      }
    } else if (realtimeUserOrdersSSESupported()) {
      let fellBack = false;
      const startFallbackPolling = () => {
        if (!fellBack) {
          fellBack = true;
          stopPolling = startPolling();
        }
      };
      try {
        unsubscribers.push(
          subscribeRemoteUserOrdersSSE(
            (orders) => {
              void saveUserOrders(orders).then(handler);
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
