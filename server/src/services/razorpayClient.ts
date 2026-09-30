import { getRazorpayKeyId, getRazorpayKeySecret } from '../config/env';

export const RAZORPAY_ORDERS_URL = 'https://api.razorpay.com/v1/orders';
export const RAZORPAY_PAYMENTS_URL = 'https://api.razorpay.com/v1/payments';

export interface RazorpayCredentials {
  keyId: string;
  authHeader: string;
}

export async function razorpayCredentials(): Promise<RazorpayCredentials | null> {
  let keyId: string;
  let keySecret: string;

  try {
    keyId = getRazorpayKeyId();
    keySecret = getRazorpayKeySecret();
  } catch {
    return null;
  }

  return {
    keyId,
    authHeader: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
  };
}

export async function razorpayAuthHeader(): Promise<string | null> {
  const credentials = await razorpayCredentials();
  return credentials === null ? null : credentials.authHeader;
}

export interface RazorpayOrderPayment {
  id?: unknown;
  status?: unknown;
}
