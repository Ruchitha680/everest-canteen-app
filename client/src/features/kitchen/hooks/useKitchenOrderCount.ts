import { useMemo } from 'react';

import { useFeatureFlags } from '../../../services/featureFlags/FeatureFlagsContext';
import { isKitchenOngoingOrder } from '../../orders/services/orderTabs';
import { useKitchenQueue } from './useKitchenQueue';

export function useKitchenOrderCount(enabled: boolean): number {
  const { flags } = useFeatureFlags();
  const { orders } = useKitchenQueue(flags.refundFeature, enabled);

  return useMemo(
    () => (enabled ? orders.filter(isKitchenOngoingOrder).length : 0),
    [enabled, orders],
  );
}
