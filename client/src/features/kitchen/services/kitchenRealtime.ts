import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import type { OrderSummary } from '../../orders/types';
import { isOrderSummary } from '../../orders/services/orderSummaryGuard';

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
    ? where('status', 'in', ['Confirmed', 'Accepted'] as const)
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
