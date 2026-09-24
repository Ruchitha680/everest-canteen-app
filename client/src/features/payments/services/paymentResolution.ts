import { getDeviceFCMToken } from '../../notifications/hooks/useFCMToken';
import type { CheckoutSession } from '../types';
import { resolvePaymentStatus } from './paymentsApi';

export type PaymentCheckoutResolution = 'paid' | 'not_paid' | 'error';

export async function resolveCheckoutSession(
  checkoutSession: CheckoutSession,
  token: string,
): Promise<PaymentCheckoutResolution> {
  try {
    const fcmToken = await getDeviceFCMToken();
    const response = await resolvePaymentStatus(
      checkoutSession.razorpayOrderId,
      token,
      fcmToken ?? undefined,
    );
    return response.paid ? 'paid' : 'not_paid';
  } catch {
    return 'error';
  }
}
