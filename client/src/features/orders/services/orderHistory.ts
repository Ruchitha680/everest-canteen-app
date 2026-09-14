import type { OrderSummary } from '../types';

/** Completed orders stay visible in history for this long after being marked Done. */
export const ORDER_RETENTION_HOURS = 72;

/**
 * True while a Done order is inside its 72-hour window; unknown-age orders
 * stay visible.
 */
export function doneOrderWithinRetention(
  order: Pick<OrderSummary, 'status' | 'completedAt'>,
  now: Date = new Date(),
): boolean {
  if (order.status !== 'Done' || order.completedAt === undefined) {
    return true;
  }
  const completedMs = Date.parse(order.completedAt);
  if (Number.isNaN(completedMs)) {
    return true;
  }
  return now.getTime() - completedMs < ORDER_RETENTION_HOURS * 60 * 60 * 1000;
}
