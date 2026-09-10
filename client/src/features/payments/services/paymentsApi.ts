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

export interface ResolvePaymentResponse {
  paid: boolean;
  orderId?: string;
}

/**
 * Asks the server to check the actual Razorpay payment state for a checkout
 * that ended without a client-side success signal (e.g. the iOS Safari UPI
 * redirect whose in-page handler was lost). The server creates the order from
 * the Razorpay truth, so the app can truthfully show success or retry.
 */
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
