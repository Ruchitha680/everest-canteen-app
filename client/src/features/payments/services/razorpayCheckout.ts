import { Platform } from 'react-native';

import { palette } from '../../../theme/colors';
import type {
  CheckoutConfirmation,
  CheckoutResult,
  CheckoutSession,
} from '../types';

const CHECKOUT_JS_URL = 'https://checkout.razorpay.com/v1/checkout.js';

type WebRazorpayInstance = { open: () => void };
type WebRazorpayOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  theme: { color: string };
  handler: (response: CheckoutConfirmation) => void;
  modal: { ondismiss: () => void };
};
type WebRazorpayConstructor = new (
  options: WebRazorpayOptions,
) => WebRazorpayInstance;

declare global {
  interface Window {
    Razorpay?: WebRazorpayConstructor;
  }
}

let checkoutScriptPromise: Promise<void> | null = null;

function pickString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function toConfirmation(
  response: object | null | undefined,
): CheckoutConfirmation {
  const record = (response ?? {}) as Record<string, unknown>;
  return {
    razorpayOrderId: pickString(
      record.razorpayOrderId ?? record.razorpay_order_id,
    ),
    razorpayPaymentId: pickString(
      record.razorpayPaymentId ?? record.razorpay_payment_id,
    ),
    razorpaySignature: pickString(
      record.razorpaySignature ?? record.razorpay_signature,
    ),
  };
}

function nativeErrorToResult(err: unknown): CheckoutResult {
  const code = (err as { code?: unknown } | null)?.code;
  if (code === 'PAYMENT_CANCELLED') {
    return { kind: 'cancelled' };
  }
  return {
    kind: 'failed',
    message: err instanceof Error ? err.message : undefined,
  };
}

async function openNativeCheckout(
  session: CheckoutSession,
): Promise<CheckoutResult> {
  try {
    // Lazy require keeps the native module off web paths and works under Jest.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const RazorpayNative = require('react-native-razorpay') as {
      default: {
        open: (options: Record<string, unknown>) => Promise<unknown>;
      };
    };
    const response = await RazorpayNative.default.open({
      key: session.keyId,
      order_id: session.razorpayOrderId,
      amount: session.amountPaise,
      currency: session.currency,
      name: 'E-Canteen',
      theme: { color: palette.brandYellow },
    });
    return {
      kind: 'success',
      confirmation: toConfirmation(
        response as Record<string, unknown> | null | undefined,
      ),
    };
  } catch (err) {
    return nativeErrorToResult(err);
  }
}

function loadCheckoutScript(): Promise<void> {
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (!checkoutScriptPromise) {
    checkoutScriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CHECKOUT_JS_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        checkoutScriptPromise = null;
        reject(new Error('Failed to load Razorpay checkout'));
      };
      document.head.appendChild(script);
    });
  }
  return checkoutScriptPromise;
}

async function openWebCheckout(
  session: CheckoutSession,
): Promise<CheckoutResult> {
  try {
    await loadCheckoutScript();
  } catch (err) {
    return {
      kind: 'failed',
      message: err instanceof Error ? err.message : undefined,
    };
  }

  if (!window.Razorpay) {
    return { kind: 'failed', message: 'Razorpay checkout unavailable' };
  }

  return new Promise<CheckoutResult>((resolve) => {
    const RazorpayCtor = window.Razorpay;
    if (!RazorpayCtor) {
      resolve({ kind: 'failed', message: 'Razorpay checkout unavailable' });
      return;
    }
    const checkout = new RazorpayCtor({
      key: session.keyId,
      order_id: session.razorpayOrderId,
      amount: session.amountPaise,
      currency: session.currency,
      name: 'E-Canteen',
      theme: { color: palette.brandYellow },
      handler: (response) =>
        resolve({ kind: 'success', confirmation: toConfirmation(response) }),
      modal: { ondismiss: () => resolve({ kind: 'cancelled' }) },
    });
    checkout.open();
  });
}

export function openCheckout(
  session: CheckoutSession,
): Promise<CheckoutResult> {
  if (Platform.OS === 'android') {
    return openNativeCheckout(session);
  }
  return openWebCheckout(session);
}
