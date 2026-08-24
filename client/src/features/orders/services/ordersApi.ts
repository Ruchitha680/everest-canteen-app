import { apiGet } from '../../../services/api/apiClient';
import type { OrderSummary } from '../types';

export interface OrdersListResponse {
  orders: OrderSummary[];
}

export function listOrders(authToken: string): Promise<OrdersListResponse> {
  return apiGet<OrdersListResponse>('/api/v1/orders', { authToken });
}
