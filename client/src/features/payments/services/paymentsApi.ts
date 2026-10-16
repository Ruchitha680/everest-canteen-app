import { apiPost } from '../../../services/api/apiClient';
import type { CheckoutConfirmation, CheckoutSession } from '../types';

export interface CheckoutItemPayload {
  itemId: string;
  quantity: number;
}

export function createCheckoutSession(
  items: CheckoutItemPayload[],
  authToken: string,
  cookingRequest?: string,
): Promise<CheckoutSession> {
  const trimmed = cookingRequest?.trim();
  return apiPost<CheckoutSession>(
    '/api/v1/payments/order',
    { items, ...(trimmed ? { cookingRequest: trimmed } : {}) },
    { authToken },
  );
}

export function confirmAndCreateOrder(
  confirmation: CheckoutConfirmation,
  authToken: string,
): Promise<{ order: { orderId: string } }> {
  return apiPost('/api/v1/orders', confirmation, { authToken });
}

export interface ResolvePaymentResponse {
  paid: boolean;
  orderId?: string;
}

export function resolvePaymentStatus(
  razorpayOrderId: string,
  authToken: string,
  fcmToken?: string,
): Promise<ResolvePaymentResponse> {
  return apiPost<ResolvePaymentResponse>(
    '/api/v1/payments/resolve',
    { razorpayOrderId, fcmToken },
    { authToken },
  );
}
