import type { OrderStatus, OrderSummary } from '../types';

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'Confirmed',
  'Accepted',
  'Done',
  'Cancelled',
];

function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === 'string' &&
    (ORDER_STATUSES as readonly string[]).includes(value)
  );
}

/**
 * Runtime guard for a cached / streamed order payload.
 *
 * This MUST accept every member of the `OrderStatus` union. Both
 * `loadUserOrders` and `loadKitchenQueue` discard the ENTIRE cached array when
 * a single element fails this guard (`parsed.every(isOrderSummary) ? ... :
 * null`), so an incomplete guard silently wipes a customer's whole order
 * history. The status check used to be duplicated in four storage/realtime
 * modules; it now lives here exactly once.
 */
export function isOrderSummary(value: unknown): value is OrderSummary {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.orderId === 'string' &&
    typeof record.uid === 'string' &&
    isOrderStatus(record.status) &&
    typeof record.createdAt === 'string' &&
    Array.isArray(record.items) &&
    typeof record.amountPaise === 'number' &&
    record.currency === 'INR'
  );
}
