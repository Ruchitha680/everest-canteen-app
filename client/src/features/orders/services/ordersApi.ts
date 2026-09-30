import { apiGet, apiPost } from '../../../services/api/apiClient';
import type { OrderListResponse, OrderStatusUpdateResponse } from '../types';

export type { OrderListResponse, OrderStatusUpdateResponse };

export function listOrders(authToken: string): Promise<OrderListResponse> {
  return apiGet<OrderListResponse>('/api/v1/orders', { authToken });
}

export function cancelOwnOrder(
  authToken: string,
  orderId: string,
): Promise<OrderStatusUpdateResponse> {
  return apiPost<OrderStatusUpdateResponse>(
    `/api/v1/orders/${orderId}/cancel`,
    undefined,
    { authToken },
  );
}
