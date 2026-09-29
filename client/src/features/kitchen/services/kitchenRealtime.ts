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
import type { OrderSummary } from '../../orders/types';
import { isOrderSummary } from '../../orders/services/orderSummaryGuard';

export function realtimeKitchenSupported(): boolean {
  return Platform.OS === 'web' && remoteSyncEnabled();
}

export function realtimeKitchenSSESupported(): boolean {
  return Platform.OS !== 'web' && remoteSyncEnabled();
}

function toOrderSummary(data: unknown): OrderSummary | null {
  return isOrderSummary(data) ? data : null;
}

export function subscribeRemotePendingOrders(
  onOrders: (orders: OrderSummary[]) => void,
  onError?: () => void,
  includeRefundStatuses = false,
): () => void {
  const ordersRef = collection(getFirebaseFirestore(), 'orders');
  const statusFilter = includeRefundStatuses
    ? where('status', 'in', ['Confirmed', 'Accepted', 'Cancelled'] as const)
    : where('status', '==', 'Confirmed');

  const pendingQuery = query(
    ordersRef,
    statusFilter,
    orderBy('createdAt', 'desc'),
    orderBy('orderId', 'desc'),
  );
  return onSnapshot(
    pendingQuery,
    (snapshot) => {
      const orders = snapshot.docs
        .map((doc) => toOrderSummary(doc.data()))
        .filter((order): order is OrderSummary => order !== null);
      onOrders(orders);
    },
    () => onError?.(),
  );
}

export function subscribeRemotePendingOrdersSSE(
  onOrders: (orders: OrderSummary[]) => void,
  onError?: () => void,
  getAuthToken?: () => Promise<string | null>,
): () => void {
  return subscribeToSseStream({
    path: '/api/v1/kitchen/orders/stream',
    onPayload: (payload) => {
      const raw = (payload as { orders?: unknown } | null)?.orders;
      if (!Array.isArray(raw)) {
        return;
      }
      const orders = raw
        .map(toOrderSummary)
        .filter((order): order is OrderSummary => order !== null);
      onOrders(orders);
    },
    onError,
    getAuthToken,
  });
}
