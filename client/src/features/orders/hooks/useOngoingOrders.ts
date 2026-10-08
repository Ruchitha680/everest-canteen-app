import { useMemo } from 'react';

import { useFeatureFlags } from '../../../services/featureFlags/FeatureFlagsContext';
import { isOngoingOrder } from '../services/orderTabs';
import type { OrderSummary } from '../types';

export function useOngoingOrders(orders: OrderSummary[]): {
  ongoingOrders: OrderSummary[];
  ongoingOrderIds: string[];
} {
  const { flags } = useFeatureFlags();

  const ongoingOrders = useMemo(
    () => orders.filter((order) => isOngoingOrder(order, flags.refundFeature)),
    [orders, flags.refundFeature],
  );

  const ongoingOrderIds = useMemo(
    () => ongoingOrders.map((order) => order.orderId),
    [ongoingOrders],
  );

  return { ongoingOrders, ongoingOrderIds };
}
