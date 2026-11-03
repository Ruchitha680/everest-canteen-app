import type {
  OrderCounts,
  OrderStatus,
  OrderSummary,
  RefundStatus,
} from '../types';

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'Confirmed',
  'Accepted',
  'Done',
  'Cancelled',
];

export const REFUND_STATUSES: readonly RefundStatus[] = [
  'none',
  'pending',
  'processed',
  'failed',
  'skipped',
];

function isOrderStatus(value: unknown): value is OrderStatus {
  return (
    typeof value === 'string' &&
    (ORDER_STATUSES as readonly string[]).includes(value)
  );
}

function isRefundStatus(value: unknown): value is RefundStatus {
  return (
    typeof value === 'string' &&
    (REFUND_STATUSES as readonly string[]).includes(value)
  );
}

function areOptionalFieldsValid(record: Record<string, unknown>): boolean {
  if (
    record.cookingRequest !== undefined &&
    typeof record.cookingRequest !== 'string'
  ) {
    return false;
  }
  if (
    record.refundStatus !== undefined &&
    !isRefundStatus(record.refundStatus)
  ) {
    return false;
  }
  if (
    record.refundAmountPaise !== undefined &&
    typeof record.refundAmountPaise !== 'number'
  ) {
    return false;
  }
  if (record.refundId !== undefined && typeof record.refundId !== 'string') {
    return false;
  }
  if (
    record.refundBankReferenceNumber !== undefined &&
    typeof record.refundBankReferenceNumber !== 'string'
  ) {
    return false;
  }
  return true;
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
    record.currency === 'INR' &&
    areOptionalFieldsValid(record)
  );
}

export function isOrderCounts(value: unknown): value is OrderCounts {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.ongoing === 'number' && typeof record.delivered === 'number'
  );
}
