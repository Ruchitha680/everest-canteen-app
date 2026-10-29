import { useCallback, useEffect, useState } from 'react';

import type { OrderSummary } from '../../orders/types';
import { compareNewestFirst } from '../../orders/services/compareNewestFirst';
import {
  loadKitchenQueue,
  subscribeToKitchenQueue,
} from '../services/kitchenQueueStorage';

export function useKitchenQueue(includeRefundStatuses = false): {
  orders: OrderSummary[];
  refresh: () => void;
} {
  const [orders, setOrders] = useState<OrderSummary[]>([]);

  const refresh = useCallback(() => {
    void loadKitchenQueue().then((queue) => {
      setOrders(queue ? [...queue].sort(compareNewestFirst) : []);
    });
  }, []);

  useEffect(() => {
    refresh();
    return subscribeToKitchenQueue(refresh, includeRefundStatuses);
  }, [refresh, includeRefundStatuses]);

  return { orders, refresh };
}
