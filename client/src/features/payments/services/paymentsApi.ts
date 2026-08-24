import { apiPost } from '../../../services/api/apiClient';
import type { CheckoutConfirmation, CheckoutSession } from '../types';

export function createCheckoutSession(
  items: { itemId: string; quantity: number }[],
  authToken: string,
): Promise<CheckoutSession> {
  return apiPost<CheckoutSession>(
    '/api/v1/payments/order',
    { items },
    { authToken },
  );
}

export function confirmAndCreateOrder(
  confirmation: CheckoutConfirmation,
  authToken: string,
): Promise<{ order: { orderId: string } }> {
  return apiPost('/api/v1/orders', confirmation, { authToken });
}
