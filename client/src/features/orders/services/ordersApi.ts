import { apiGet, apiPatch } from '../../../services/api/apiClient';
import type { OrderSummary } from '../types';

export interface OrdersListResponse {
  orders: OrderSummary[];
}

export interface OrderStatusUpdateResponse {
  order: OrderSummary;
}

export function listOrders(authToken: string): Promise<OrdersListResponse> {
  return apiGet<OrdersListResponse>('/api/v1/orders', { authToken });
}

export function cancelOwnOrder(
  authToken: string,
  orderId: string,
): Promise<OrderStatusUpdateResponse> {
  return apiPatch<OrderStatusUpdateResponse>(
    `/api/v1/orders/${orderId}/status`,
    { status: 'Cancelled' },
    { authToken },
  );
}
