import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '../../../services/firebase/firebase';
import type { OrderSummary } from '../types';
import { isOrderSummary } from './orderSummaryGuard';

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
