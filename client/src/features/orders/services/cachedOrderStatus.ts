import type { OrderSummary } from '../types';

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
