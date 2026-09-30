import { getRazorpayKeyId, getRazorpayKeySecret } from '../config/env';

/**
 * Shared Razorpay REST access: base URLs, credential-based auth, and the
 * response shapes the provider returns.
 *
 * Credentials are read lazily, inside {@link razorpayAuthHeader}, never at
 * module load. Reading them at import time would make the whole module graph
 * depend on `RAZORPAY_KEY_ID` being set the instant the process starts, which
 * breaks the deployed Functions (secrets are bound per-invocation) and the
 * contract test suites (which populate `process.env` after the imports are
 * hoisted).
 *
 * Error handling deliberately stays with the callers. The services disagree on
 * purpose: order resolution degrades quietly, checkout throws
 * `PaymentProviderError`, and refunds return tagged reasons. Only transport
 * concerns live here.
 */

export const RAZORPAY_ORDERS_URL = 'https://api.razorpay.com/v1/orders';
export const RAZORPAY_PAYMENTS_URL = 'https://api.razorpay.com/v1/payments';

/** The Razorpay API key pair, resolved from the environment. */
export interface RazorpayCredentials {
  /** Public key id, handed to the browser so it can open checkout. */
  keyId: string;
  /** Complete HTTP Basic `Authorization` header value for server calls. */
  authHeader: string;
}

/**
 * Resolves the Razorpay credentials, or `null` when they are not configured.
 * Callers must handle `null` before making a request.
 */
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

/**
 * Convenience wrapper for callers that only need the auth header.
 */
export async function razorpayAuthHeader(): Promise<string | null> {
  const credentials = await razorpayCredentials();
  return credentials === null ? null : credentials.authHeader;
}

/** A payment as returned by Razorpay's payment fetch endpoints. */
export interface RazorpayOrderPayment {
  id?: unknown;
  status?: unknown;
}
