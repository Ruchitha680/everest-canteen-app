import type { OrderSummary } from '../types';
import { compareNewestFirst } from './compareNewestFirst';
import { doneOrderWithinRetention } from './orderHistory';

export function isCancelledOrder(order: Pick<OrderSummary, 'status'>): boolean {
  return order.status === 'Cancelled';
}

export function isKitchenOngoingOrder(
  order: Pick<OrderSummary, 'status'>,
): boolean {
  return order.status === 'Confirmed' || order.status === 'Accepted';
}

export function isDeliveredOrder(
  order: Pick<OrderSummary, 'status' | 'completedAt'>,
  now: Date = new Date(),
): boolean {
  return order.status === 'Done' && doneOrderWithinRetention(order, now);
}

export function isOngoingOrder(
  order: Pick<OrderSummary, 'status'>,
  refundFeatureEnabled: boolean,
): boolean {
  if (order.status === 'Confirmed') {
    return true;
  }
  return refundFeatureEnabled && order.status === 'Accepted';
}

export function dedupeOrders(orders: OrderSummary[]): OrderSummary[] {
  const seen = new Set<string>();
  const deduped: OrderSummary[] = [];
  for (const order of orders) {
    if (!seen.has(order.orderId)) {
      seen.add(order.orderId);
      deduped.push(order);
    }
  }
  return deduped;
}

export interface OrderTabs {
  ongoing: OrderSummary[];
  delivered: OrderSummary[];
  cancelled: OrderSummary[];
}

export function partitionOrders(
  orders: OrderSummary[],
  refundFeatureEnabled: boolean,
  now: Date = new Date(),
): OrderTabs {
  return {
    ongoing: orders.filter((order) =>
      isOngoingOrder(order, refundFeatureEnabled),
    ),
    delivered: orders
      .filter((order) => isDeliveredOrder(order, now))
      .sort(compareNewestFirst),
    cancelled: orders.filter(isCancelledOrder).sort(compareNewestFirst),
  };
}
