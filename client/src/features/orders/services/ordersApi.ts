import { apiGet, apiPost } from '../../../services/api/apiClient';
import type {
  OrderListResponse,
  OrderStatusUpdateResponse,
  StatusTab,
} from '../types';

function orderListPath(view?: StatusTab): string {
  return view === undefined
    ? '/api/v1/orders'
    : `/api/v1/orders?view=${encodeURIComponent(view)}`;
}

export function listOrders(
  authToken: string,
  view?: StatusTab,
): Promise<OrderListResponse> {
  return apiGet<OrderListResponse>(orderListPath(view), { authToken });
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
