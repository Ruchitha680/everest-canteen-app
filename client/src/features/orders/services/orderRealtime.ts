import { Platform } from 'react-native';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { subscribeToSseStream } from '../../../services/api/sseClient';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import type { OrderSummary } from '../types';

export function realtimeOrdersSupported(): boolean {
  return Platform.OS === 'web' && remoteSyncEnabled();
}

export function realtimeUserOrdersSSESupported(): boolean {
  return Platform.OS !== 'web' && remoteSyncEnabled();
}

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

export function subscribeRemoteUserOrders(
  uid: string,
  onOrders: (orders: OrderSummary[]) => void,
  onError?: () => void,
): () => void {
  const userOrdersQuery = query(
    collection(getFirebaseFirestore(), 'orders'),
    where('uid', '==', uid),
    orderBy('createdAt', 'desc'),
    orderBy('orderId', 'desc'),
  );
  return onSnapshot(
    userOrdersQuery,
    (snapshot) => {
      const orders = snapshot.docs
        .map((doc) => doc.data())
        .filter(isOrderSummary);
      onOrders(orders);
    },
    () => onError?.(),
  );
}

/**
 * Android's live user-orders channel via Server-Sent Events. The server
 * pushes the full `{ orders }` list for the authenticated user on connect
 * and again whenever that user's orders change. Requires the auth token:
 * the endpoint is auth-gated and the server scopes to the caller's uid.
 */
export function subscribeRemoteUserOrdersSSE(
  onOrders: (orders: OrderSummary[]) => void,
  onError?: () => void,
  getAuthToken?: () => Promise<string | null>,
): () => void {
  return subscribeToSseStream({
    path: '/api/v1/orders/stream',
    onPayload: (payload) => {
      const raw = (payload as { orders?: unknown } | null)?.orders;
      if (!Array.isArray(raw)) {
        return;
      }
      const orders = raw
        .filter(isOrderSummary)
        .map((entry) => entry as OrderSummary);
      onOrders(orders);
    },
    onError,
    getAuthToken,
  });
}
