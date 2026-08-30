import { Platform } from 'react-native';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import { remoteSyncEnabled } from '../../menu/services/menuApi';
import type { OrderSummary } from '../../orders/types';

export function realtimeKitchenSupported(): boolean {
  return Platform.OS === 'web' && remoteSyncEnabled();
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

function toOrderSummary(data: unknown): OrderSummary | null {
  return isOrderSummary(data) ? data : null;
}

export function subscribeRemotePendingOrders(
  onOrders: (orders: OrderSummary[]) => void,
  onError?: () => void,
): () => void {
  const pendingQuery = query(
    collection(getFirebaseFirestore(), 'orders'),
    where('status', '==', 'Confirmed'),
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
