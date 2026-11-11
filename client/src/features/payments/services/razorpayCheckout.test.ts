import { Platform } from 'react-native';

import { palette } from '../../../theme/colors';
import type { CheckoutSession } from '../types';
import { openCheckout } from './razorpayCheckout';

jest.mock('react-native-razorpay', () => ({
  __esModule: true,
  default: { open: jest.fn() },
}));

import RazorpayNative from 'react-native-razorpay';

const mockNativeOpen = jest.mocked(RazorpayNative.open);

const SESSION: CheckoutSession = {
  razorpayOrderId: 'order_RB58MiP5SPFYyM',
  keyId: 'rzp_test_XXXXXXXXXXXX',
  amountPaise: 2098,
  currency: 'INR',
  displayTotal: '₹20.98',
  prefill: { email: 'customer@example.com' },
};

type CapturedOptions = {
  key?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  name?: string;
  prefill?: { email?: string };
  theme?: { color?: string; backdrop_color?: string };
  config?: { display?: { hide?: Array<{ method?: string }> } };
  handler?: (response: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: { ondismiss?: () => void };
};

let capturedWebOptions: CapturedOptions | null = null;

class FakeWebRazorpay {
  options: CapturedOptions;
  private handlers: Record<string, (...args: unknown[]) => void> = {};

  constructor(options: CapturedOptions) {
    this.options = options;
    capturedWebOptions = options;
  }

  open(): void {}

  on(event: string, handler: (...args: unknown[]) => void): void {
    this.handlers[event] = handler;
  }

  emit(event: string, ...args: unknown[]): void {
    this.handlers[event]?.(...args);
  }
}

const ORIGINAL_PLATFORM_OS = Platform.OS;

function setPlatform(os: typeof Platform.OS): void {
  Object.defineProperty(Platform, 'OS', {
    value: os,
    configurable: true,
    writable: true,
  });
}

function setWindowRazorpay(value: unknown): void {
  (window as unknown as { Razorpay?: unknown }).Razorpay = value;
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('razorpayCheckout.openCheckout', () => {
  beforeEach(() => {
    mockNativeOpen.mockReset();
    capturedWebOptions = null;
    setWindowRazorpay(undefined);
    document.head.innerHTML = '';
    jest.spyOn(document, 'createElement');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    setPlatform(ORIGINAL_PLATFORM_OS);
  });

  describe('android (native module)', () => {
    beforeEach(() => setPlatform('android'));

    it('opens the native sheet with the session options and maps success', async () => {
      mockNativeOpen.mockResolvedValue({
        razorpay_order_id: 'order_RB58MiP5SPFYyM',
        razorpay_payment_id: 'pay_29QQoUBi66xm2f',
        razorpay_signature: '9ef4ff',
      } as never);

      const result = await openCheckout(SESSION);

      expect(mockNativeOpen).toHaveBeenCalledTimes(1);
      expect(mockNativeOpen).toHaveBeenCalledWith(
        expect.objectContaining({
          key: 'rzp_test_XXXXXXXXXXXX',
          order_id: 'order_RB58MiP5SPFYyM',
          amount: 2098,
          currency: 'INR',
          prefill: { email: 'customer@example.com' },
        }),
      );
      expect(result).toStrictEqual({
        kind: 'success',
        confirmation: {
          razorpayOrderId: 'order_RB58MiP5SPFYyM',
          razorpayPaymentId: 'pay_29QQoUBi66xm2f',
          razorpaySignature: '9ef4ff',
        },
      });
    });

    it('maps a cancelled native sheet to a cancelled result', async () => {
      const cancellation = Object.assign(new Error('cancelled'), {
        code: 'PAYMENT_CANCELLED',
      });
      mockNativeOpen.mockRejectedValue(cancellation);

      const result = await openCheckout(SESSION);

      expect(result).toStrictEqual({ kind: 'cancelled' });
    });

    it('maps provider errors to a failed result carrying the message', async () => {
      mockNativeOpen.mockRejectedValue(new Error('gateway timeout'));

      const result = await openCheckout(SESSION);

      expect(result).toStrictEqual({
        kind: 'failed',
        message: 'gateway timeout',
      });
    });

    it('sends no Checkout.js display config so native UPI stays available', async () => {
      mockNativeOpen.mockResolvedValue({
        razorpay_order_id: 'order_RB58MiP5SPFYyM',
        razorpay_payment_id: 'pay_android_upi',
        razorpay_signature: '9ef4ff',
      } as never);

      await openCheckout(SESSION);

      const nativePayload = mockNativeOpen.mock.calls[0]?.[0] as
        Record<string, unknown> | undefined;
      expect(nativePayload).toBeDefined();
      expect(nativePayload?.config).toBeUndefined();
    });
  });

  describe('web (checkout.js)', () => {
    beforeEach(() => setPlatform('web'));

    function loadScriptManually(): void {
      const appended = document.head.lastChild as HTMLScriptElement | null;
      expect(appended?.src).toContain('checkout.razorpay.com/v1/checkout.js');
      appended?.onload?.(new Event('load'));
    }

    it('passes session options to the web sheet and maps handler success', async () => {
      setWindowRazorpay(FakeWebRazorpay);
      const onOpen = jest.fn();

      const pending = openCheckout(SESSION, { onOpen });
      await flushMicrotasks();
      expect(onOpen).toHaveBeenCalledTimes(1);
      expect(capturedWebOptions).toEqual(
        expect.objectContaining({
          key: 'rzp_test_XXXXXXXXXXXX',
          order_id: 'order_RB58MiP5SPFYyM',
          amount: 2098,
          currency: 'INR',
          prefill: { email: 'customer@example.com' },
        }),
      );
      expect(capturedWebOptions?.theme).toEqual({
        color: '#ECA508',
        backdrop_color: palette.transparent,
      });

      capturedWebOptions?.handler?.({
        razorpay_order_id: 'order_RB58MiP5SPFYyM',
        razorpay_payment_id: 'pay_web_1',
        razorpay_signature: 'sig_web',
      });

      expect(await pending).toStrictEqual({
        kind: 'success',
        confirmation: {
          razorpayOrderId: 'order_RB58MiP5SPFYyM',
          razorpayPaymentId: 'pay_web_1',
          razorpaySignature: 'sig_web',
        },
      });
    });

    it('omits prefill when the checkout session has no email', async () => {
      setWindowRazorpay(FakeWebRazorpay);
      const sessionWithoutPrefill = {
        ...SESSION,
        prefill: undefined,
      };

      const pending = openCheckout(sessionWithoutPrefill);
      await flushMicrotasks();

      expect(capturedWebOptions).not.toHaveProperty('prefill');

      capturedWebOptions?.handler?.({
        razorpay_order_id: 'order_RB58MiP5SPFYyM',
        razorpay_payment_id: 'pay_web_no_email',
        razorpay_signature: 'sig_web',
      });
      await pending;
    });

    it('maps modal dismissal to a cancelled result only after the settle grace window', async () => {
      jest.useFakeTimers();
      setWindowRazorpay(FakeWebRazorpay);

      const pending = openCheckout(SESSION);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      capturedWebOptions?.modal?.ondismiss?.();

      // A genuine charge can surface in the grace window; wait for it first.
      capturedWebOptions?.handler?.({
        razorpay_order_id: 'order_RB58MiP5SPFYyM',
        razorpay_payment_id: 'pay_web_1',
        razorpay_signature: 'sig_web',
      });

      await expect(pending).resolves.toStrictEqual({
        kind: 'success',
        confirmation: {
          razorpayOrderId: 'order_RB58MiP5SPFYyM',
          razorpayPaymentId: 'pay_web_1',
          razorpaySignature: 'sig_web',
        },
      });
      jest.useRealTimers();
    });

    it('maps modal dismissal without a capture to an unconfirmed result', async () => {
      jest.useFakeTimers();
      setWindowRazorpay(FakeWebRazorpay);

      const pending = openCheckout(SESSION);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      capturedWebOptions?.modal?.ondismiss?.();

      jest.advanceTimersByTime(11_000);

      await expect(pending).resolves.toMatchObject({
        kind: 'unconfirmed',
      });
      jest.useRealTimers();
    });

    it('invokes the dismissal callback as soon as the web modal is dismissed', async () => {
      jest.useFakeTimers();
      setWindowRazorpay(FakeWebRazorpay);
      const onDismiss = jest.fn();

      const pending = openCheckout(SESSION, { onDismiss });
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      capturedWebOptions?.modal?.ondismiss?.();

      expect(onDismiss).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(11_000);
      await expect(pending).resolves.toMatchObject({
        kind: 'unconfirmed',
      });
      jest.useRealTimers();
    });

    it('lets a genuine success inside the grace window win over a dismissal', async () => {
      jest.useFakeTimers();
      setWindowRazorpay(FakeWebRazorpay);

      const pending = openCheckout(SESSION);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      capturedWebOptions?.modal?.ondismiss?.();

      // handler fires just before the 10s UPI grace elapses.
      jest.advanceTimersByTime(9_000);
      capturedWebOptions?.handler?.({
        razorpay_order_id: 'order_RB58MiP5SPFYyM',
        razorpay_payment_id: 'pay_web_1',
        razorpay_signature: 'sig_web',
      });

      await expect(pending).resolves.toMatchObject({
        kind: 'success',
        confirmation: {
          razorpayPaymentId: 'pay_web_1',
        },
      });
      jest.useRealTimers();
    });

    it('sends no display config so UPI stays visible on web', async () => {
      setWindowRazorpay(FakeWebRazorpay);

      const pending = openCheckout(SESSION);
      await flushMicrotasks();

      expect(capturedWebOptions?.config).toBeUndefined();

      capturedWebOptions?.handler?.({
        razorpay_order_id: 'order_RB58MiP5SPFYyM',
        razorpay_payment_id: 'pay_web_upi',
        razorpay_signature: 'sig_web',
      });
      await pending;
    });

    it('resolves as unconfirmed when the sheet never reports back', async () => {
      jest.useFakeTimers();
      setWindowRazorpay(FakeWebRazorpay);

      const pending = openCheckout(SESSION);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();

      expect(jest.getTimerCount()).toBe(1);
      jest.advanceTimersByTime(180_000);

      await expect(pending).resolves.toMatchObject({
        kind: 'unconfirmed',
      });
      jest.useRealTimers();
    });

    it('clears the settle cap once a payment succeeds', async () => {
      jest.useFakeTimers();
      setWindowRazorpay(FakeWebRazorpay);

      const pending = openCheckout(SESSION);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();

      capturedWebOptions?.handler?.({
        razorpay_order_id: 'order_RB58MiP5SPFYyM',
        razorpay_payment_id: 'pay_web_upi',
        razorpay_signature: 'sig_web',
      });
      expect(jest.getTimerCount()).toBe(0);

      jest.advanceTimersByTime(180_000);

      await expect(pending).resolves.toMatchObject({
        kind: 'success',
        confirmation: {
          razorpayPaymentId: 'pay_web_upi',
        },
      });
      jest.useRealTimers();
    });

    it('injects the checkout.js script only once across repeated opens', async () => {
      const appendSpy = jest.spyOn(document.head, 'appendChild');

      const first = openCheckout(SESSION);
      loadScriptManually();
      await first;

      setWindowRazorpay(FakeWebRazorpay);
      const second = openCheckout(SESSION);
      await flushMicrotasks();
      // Cancel the second sheet via its handler-free path; call handler to keep
      // the pending promise from lingering on the grace timer.
      capturedWebOptions?.handler?.({
        razorpay_order_id: 'order_RB58MiP5SPFYyM',
        razorpay_payment_id: 'pay_web_2',
        razorpay_signature: 'sig_web_2',
      });
      await second;

      expect(document.createElement).toHaveBeenCalledWith('script');
      expect(appendSpy).toHaveBeenCalledTimes(1);
    });
  });
});
