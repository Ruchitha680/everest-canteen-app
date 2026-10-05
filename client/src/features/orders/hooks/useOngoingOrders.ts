import { useMemo } from 'react';

import { useFeatureFlags } from '../../../services/featureFlags/FeatureFlagsContext';
import type { OrderSummary } from '../types';

export function useOngoingOrders(orders: OrderSummary[]): {
  ongoingOrders: OrderSummary[];
  ongoingOrderIds: string[];
} {
  const { flags } = useFeatureFlags();

  const ongoingOrders = useMemo(
    () =>
      orders.filter((order) => {
        if (order.status === 'Confirmed') {
          return true;
        }
        if (!flags.refundFeature) {
          return false;
        }
        return order.status === 'Accepted' || order.status === 'Cancelled';
      }),
    [orders, flags.refundFeature],
  );

  const ongoingOrderIds = useMemo(
    () => ongoingOrders.map((order) => order.orderId),
    [ongoingOrders],
  );

  return { ongoingOrders, ongoingOrderIds };
}
