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
import type { OrderCounts, OrderSummary, StatusTab } from '../types';
import { isOrderCounts, isOrderSummary } from './orderSummaryGuard';

export function realtimeUserOrdersSSESupported(): boolean {
  return Platform.OS !== 'web' && remoteSyncEnabled();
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

function ordersStreamPath(view?: StatusTab): string {
  return view === undefined
    ? '/api/v1/orders/stream'
    : `/api/v1/orders/stream?view=${encodeURIComponent(view)}`;
}

export function subscribeRemoteUserOrdersSSE(
  onOrders: (orders: OrderSummary[], counts?: OrderCounts) => void,
  onError?: () => void,
  getAuthToken?: () => Promise<string | null>,
  view?: StatusTab,
): () => void {
  return subscribeToSseStream({
    path: ordersStreamPath(view),
    onPayload: (payload) => {
      const raw = (payload as { orders?: unknown } | null)?.orders;
      if (!Array.isArray(raw)) {
        return;
      }
      const orders = raw
        .filter(isOrderSummary)
        .map((entry) => entry as OrderSummary);
      const counts = (payload as { counts?: unknown } | null)?.counts;
      onOrders(orders, isOrderCounts(counts) ? counts : undefined);
    },
    onError,
    getAuthToken,
  });
}
