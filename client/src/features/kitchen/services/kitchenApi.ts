import { apiGet, apiPatch } from '../../../services/api/apiClient';
import type { OrderSummary } from '../../orders/types';

export interface KitchenQueueResponse {
  orders: OrderSummary[];
}

export interface OrderStatusUpdateResponse {
  order: OrderSummary;
}

export function fetchPendingKitchenQueue(
  authToken: string,
): Promise<KitchenQueueResponse> {
  return apiGet<KitchenQueueResponse>('/api/v1/kitchen/orders', { authToken });
}

export function fetchCompletedKitchenQueue(
  authToken: string,
): Promise<KitchenQueueResponse> {
  return apiGet<KitchenQueueResponse>('/api/v1/kitchen/orders?status=Done', {
    authToken,
  });
}

export function markOrderDone(
  authToken: string,
  orderId: string,
): Promise<OrderStatusUpdateResponse> {
  return apiPatch<OrderStatusUpdateResponse>(
    `/api/v1/orders/${orderId}/status`,
    { status: 'Done' },
    { authToken },
  );
}

export function acceptOrder(
  authToken: string,
  orderId: string,
): Promise<OrderStatusUpdateResponse> {
  return apiPatch<OrderStatusUpdateResponse>(
    `/api/v1/orders/${orderId}/status`,
    { status: 'Accepted' },
    { authToken },
  );
}

export function cancelOrder(
  authToken: string,
  orderId: string,
): Promise<OrderStatusUpdateResponse> {
  return apiPatch<OrderStatusUpdateResponse>(
    `/api/v1/orders/${orderId}/status`,
    { status: 'Cancelled' },
    { authToken },
  );
}
