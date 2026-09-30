import type { OrderSummary } from '../types';

/**
 * Rewrites the status of one cached order in place, leaving every other cached
 * order untouched. Used to reflect a status change optimistically so the UI
 * updates before the server round-trip settles; the server stays authoritative
 * and a refresh overwrites whatever was written here.
 *
 * No-ops when nothing is cached yet or when the order is not in the cache, so
 * it can never resurrect an order the user does not have.
 */
export async function setCachedOrderStatus(
  load: () => Promise<OrderSummary[] | null>,
  save: (orders: OrderSummary[]) => Promise<void>,
  orderId: string,
  status: OrderSummary['status'],
): Promise<void> {
  const orders = await load();
  if (!orders || !orders.some((order) => order.orderId === orderId)) {
    return;
  }
  await save(
    orders.map((order) =>
      order.orderId === orderId ? { ...order, status } : order,
    ),
  );
}
