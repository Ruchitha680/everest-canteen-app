import { Platform } from 'react-native';

import strings from '../../../constants/strings.json';
import { palette } from '../../../theme/colors';
import type {
  CheckoutConfirmation,
  CheckoutPrefill,
  CheckoutResult,
  CheckoutSession,
} from '../types';

const CHECKOUT_JS_URL =
  'https://checkout.razorpay.com/v1/checkout.js?v=everest-canteen-2';
const WEB_CHECKOUT_BACKDROP_COLOR = palette.transparent;

const ONDISMISS_GRACE_MS = 10_000;

const CHECKOUT_SETTLE_TIMEOUT_MS = 180_000;

export interface OpenCheckoutOptions {
  onOpen?: () => void;
  onDismiss?: () => void;
}

type WebRazorpayInstance = {
  open: () => void;
  on: (event: string, handler: (response: unknown) => void) => void;
};
type WebRazorpayOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  prefill?: CheckoutPrefill;
  theme: { color: string; backdrop_color: string };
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

let nativeModuleAvailable: boolean | null = null;

export function isNativeRazorpayAvailable(): boolean {
  if (nativeModuleAvailable !== null) {
    return nativeModuleAvailable;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-razorpay') as {
      default: { open: (...args: unknown[]) => unknown } | null;
    };
    nativeModuleAvailable = Boolean(mod?.default);
  } catch {
    nativeModuleAvailable = false;
  }
  return nativeModuleAvailable;
}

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
  const msg = err instanceof Error ? err.message : '';
  if (
    msg.includes('react-native-razorpay') ||
    msg.includes('Module not found') ||
    msg.includes('Cannot find module') ||
    msg.includes("Cannot read property 'open'") ||
    msg.includes('Cannot read properties of null')
  ) {
    return {
      kind: 'failed',
      message: strings.payments.razorpayUnavailable,
    };
  }
  return {
    kind: 'failed',
    message: msg || undefined,
  };
}

async function openNativeCheckout(
  session: CheckoutSession,
): Promise<CheckoutResult> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const RazorpayNative = require('react-native-razorpay') as {
      default: {
        open: (options: Record<string, unknown>) => Promise<unknown>;
      } | null;
    };
    if (!RazorpayNative?.default) {
      return {
        kind: 'failed',
        message: strings.payments.razorpayUnavailable,
      };
    }
    const response = await RazorpayNative.default.open({
      key: session.keyId,
      order_id: session.razorpayOrderId,
      amount: session.amountPaise,
      currency: session.currency,
      name: 'E-Canteen',
      ...(session.prefill ? { prefill: session.prefill } : {}),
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
        reject(new Error(strings.payments.checkoutUnavailable));
      };
      document.head.appendChild(script);
    });
  }
  return checkoutScriptPromise;
}

async function openWebCheckout(
  session: CheckoutSession,
  options: OpenCheckoutOptions,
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
    return { kind: 'failed', message: strings.payments.checkoutUnavailable };
  }

  return new Promise<CheckoutResult>((resolve) => {
    const RazorpayCtor = window.Razorpay;
    if (!RazorpayCtor) {
      resolve({
        kind: 'failed',
        message: strings.payments.checkoutUnavailable,
      });
      return;
    }

    let settled = false;
    let dismissTimer: ReturnType<typeof setTimeout> | null = null;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    const settle = (result: CheckoutResult) => {
      if (settled) {
        return;
      }
      settled = true;
      if (dismissTimer !== null) {
        clearTimeout(dismissTimer);
        dismissTimer = null;
      }
      if (settleTimer !== null) {
        clearTimeout(settleTimer);
        settleTimer = null;
      }
      resolve(result);
    };

    const checkout = new RazorpayCtor({
      key: session.keyId,
      order_id: session.razorpayOrderId,
      amount: session.amountPaise,
      currency: session.currency,
      name: 'E-Canteen',
      ...(session.prefill ? { prefill: session.prefill } : {}),
      theme: {
        color: palette.brandYellow,
        backdrop_color: WEB_CHECKOUT_BACKDROP_COLOR,
      },
      handler: (response) =>
        settle({ kind: 'success', confirmation: toConfirmation(response) }),
      modal: {
        ondismiss: () => {
          if (settled) {
            return;
          }
          options.onDismiss?.();
          dismissTimer = setTimeout(
            () =>
              settle({
                kind: 'unconfirmed',
                message: strings.payments.paymentStatusBeingConfirmed,
              }),
            ONDISMISS_GRACE_MS,
          );
        },
      },
    });
    checkout.on('payment.failed', (response: unknown) => {
      const res = response as { error?: { description?: string } };
      settle({
        kind: 'failed',
        message: res.error?.description ?? strings.payments.paymentFailed,
      });
    });
    checkout.open();
    options.onOpen?.();
    settleTimer = setTimeout(
      () =>
        settle({
          kind: 'unconfirmed',
          message: strings.payments.paymentStatusBeingConfirmed,
        }),
      CHECKOUT_SETTLE_TIMEOUT_MS,
    );
  });
}

export function openCheckout(
  session: CheckoutSession,
  options: OpenCheckoutOptions = {},
): Promise<CheckoutResult> {
  if (Platform.OS === 'android') {
    return openNativeCheckout(session);
  }
  return openWebCheckout(session, options);
}
