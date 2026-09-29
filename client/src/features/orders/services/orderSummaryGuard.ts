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
