import { apiGet, apiPatch, apiPost } from '../../../services/api/apiClient';
import type {
  OrderListResponse,
  OrderStatusUpdateResponse,
} from '../../orders/types';
import type { ChefCancellationReason } from '../types';

export function fetchPendingKitchenQueue(
  authToken: string,
): Promise<OrderListResponse> {
  return apiGet<OrderListResponse>('/api/v1/kitchen/orders', { authToken });
}

export function fetchCompletedKitchenQueue(
  authToken: string,
): Promise<OrderListResponse> {
  return apiGet<OrderListResponse>('/api/v1/kitchen/orders?status=Done', {
    authToken,
  });
}

export function fetchCancelledKitchenQueue(
  authToken: string,
): Promise<OrderListResponse> {
  return apiGet<OrderListResponse>('/api/v1/kitchen/orders?status=Cancelled', {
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
  cancellationReason?: ChefCancellationReason,
): Promise<OrderStatusUpdateResponse> {
  return apiPost<OrderStatusUpdateResponse>(
    `/api/v1/orders/${orderId}/cancel`,
    cancellationReason ? { cancellationReason } : undefined,
    { authToken },
  );
}
