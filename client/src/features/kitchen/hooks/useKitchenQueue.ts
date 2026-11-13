import { useCallback, useEffect, useState } from 'react';

import type { OrderSummary } from '../../orders/types';
import { compareNewestFirst } from '../../orders/services/compareNewestFirst';
import {
  loadKitchenQueue,
  subscribeToKitchenQueue,
} from '../services/kitchenQueueStorage';

export function useKitchenQueue(
  includeRefundStatuses = false,
  enabled = true,
): {
  orders: OrderSummary[];
  refresh: () => void;
} {
  const [orders, setOrders] = useState<OrderSummary[]>([]);

  const refresh = useCallback(() => {
    if (!enabled) {
      setOrders([]);
      return;
    }
    void loadKitchenQueue().then((queue) => {
      setOrders(queue ? [...queue].sort(compareNewestFirst) : []);
    });
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setOrders([]);
      return undefined;
    }
    refresh();
    return subscribeToKitchenQueue(refresh, includeRefundStatuses);
  }, [refresh, includeRefundStatuses, enabled]);

  return { orders, refresh };
}
