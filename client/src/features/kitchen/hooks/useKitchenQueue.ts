import { useCallback, useEffect, useRef, useState } from 'react';

import type { OrderSummary } from '../../orders/types';
import {
  loadKitchenQueue,
  subscribeToKitchenQueue,
} from '../services/kitchenQueueStorage';

function compareNewestFirst(a: OrderSummary, b: OrderSummary): number {
  if (a.createdAt !== b.createdAt) {
    return a.createdAt < b.createdAt ? 1 : -1;
  }
  return a.orderId < b.orderId ? 1 : a.orderId > b.orderId ? -1 : 0;
}

export function useKitchenQueue(
  getAuthToken: () => Promise<string | null>,
  includeRefundStatuses = false,
): {
  orders: OrderSummary[];
  refresh: () => void;
} {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const getTokenRef = useRef(getAuthToken);
  getTokenRef.current = getAuthToken;

  const refresh = useCallback(() => {
    void loadKitchenQueue().then((queue) => {
      setOrders(queue ? [...queue].sort(compareNewestFirst) : []);
    });
  }, []);

  useEffect(() => {
    refresh();
    return subscribeToKitchenQueue(
      refresh,
      () => getTokenRef.current(),
      includeRefundStatuses,
    );
  }, [refresh, includeRefundStatuses]);

  return { orders, refresh };
}
