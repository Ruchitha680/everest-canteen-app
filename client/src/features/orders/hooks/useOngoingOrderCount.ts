import { useOngoingOrders } from './useOngoingOrders';
import { useOrdersHistory } from './useOrdersHistory';

/**
 * Live count of the signed-in user's ongoing orders.
 *
 * Shares the same cache + realtime source and refund-flag rules as the Orders
 * screen list, so the shell badge and the Ongoing tab can never disagree.
 */
export function useOngoingOrderCount(): number {
  const { orders } = useOrdersHistory({});
  const { ongoingOrders } = useOngoingOrders(orders);

  return ongoingOrders.length;
}
