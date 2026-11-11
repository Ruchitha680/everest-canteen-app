import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { useSession } from '../../auth/context/SessionContext';
import { useCart } from '../../cart/context/CartContext';
import { setCart } from '../../cart/services/cartApi';
import type {
  CartLine,
  CartTotals,
  OrderSummary,
  PaymentPopup,
} from '../types';
import {
  confirmAndCreateOrder,
  createCheckoutSession,
} from '../../payments/services/paymentsApi';
import { listOrders } from '../services/ordersApi';
import {
  clearPendingPayment,
  storePendingPayment,
} from '../../payments/services/pendingPaymentStorage';
import {
  isNativeRazorpayAvailable,
  openCheckout,
} from '../../payments/services/razorpayCheckout';
import { resolveCheckoutSession } from '../../payments/services/paymentResolution';
import type { CheckoutResult, CheckoutSession } from '../../payments/types';
import { usePaymentLockEffect } from '../../payments/hooks/usePaymentLock';
import { usePaymentTracking } from '../../payments/hooks/usePaymentTracking';
import { getDeviceFCMToken } from '../../notifications/hooks/useFCMToken';
import strings from '../../../constants/strings.json';

interface UseCheckoutOptions {
  lines: CartLine[];
  totals: CartTotals;
  ownContact?: { name: string; phone?: string };
  orders: OrderSummary[];
  refreshOrders: () => void;
}

interface WebviewCheckoutState {
  session: CheckoutSession;
  resolve: (result: CheckoutResult) => void;
}

interface ResidualPopupStrings {
  notPaidTitle: string;
  notPaidMessage: string;
  unresolvedTitle: string;
  unresolvedMessage: string;
}

export function useCheckout({
  lines,
  totals,
  ownContact,
  orders,
  refreshOrders,
}: UseCheckoutOptions): {
  placing: boolean;
  razorpayActive: boolean;
  checkingPaymentStatus: boolean;
  processingOrder: boolean;
  webviewCheckout: WebviewCheckoutState | null;
  paymentPopup: PaymentPopup | null;
  closePaymentPopup: () => void;
  handlePlaceOrder: () => Promise<void>;
  handleWebViewResult: (result: CheckoutResult) => void;
  clearProcessing: () => void;
} {
  const session = useSession();
  const cart = useCart();

  const [placing, setPlacing] = useState(false);
  const [razorpayActive, setRazorpayActive] = useState(false);
  const [checkingPaymentStatus, setCheckingPaymentStatus] = useState(false);
  const [processingOrder, setProcessingOrder] = useState(false);
  const [paymentPopup, setPaymentPopup] = useState<PaymentPopup | null>(null);
  const closePaymentPopup = useCallback(() => setPaymentPopup(null), []);
  const successAmountRef = useRef(totals.formattedTotal);

  const [webviewCheckout, setWebviewCheckout] =
    useState<WebviewCheckoutState | null>(null);
  const webviewResolveRef = useRef<((result: CheckoutResult) => void) | null>(
    null,
  );

  usePaymentLockEffect({ placing, processingOrder, paymentPopup });

  const clearProcessing = useCallback(() => setProcessingOrder(false), []);

  const [pendingSuccessOrderId, setPendingSuccessOrderId] = useState<
    string | null
  >(null);
  const successCheckStateRef = useRef({
    orderId: '',
    attempts: 0,
    lastCheckAt: 0,
  });

  const openSuccessPopup = useCallback(() => {
    setPendingSuccessOrderId(null);
    setPaymentPopup((prev) =>
      prev?.variant === 'success'
        ? prev
        : {
            variant: 'success',
            title: strings.payments.paymentSuccessTitle,
            message: strings.payments.paymentSuccess,
            amount: successAmountRef.current,
          },
    );
  }, []);

  const armSuccessPopup = useCallback((razorpayOrderId: string) => {
    setPendingSuccessOrderId(razorpayOrderId);
  }, []);

  useEffect(() => {
    if (!pendingSuccessOrderId) {
      return;
    }

    let cancelled = false;
    let checking = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    if (successCheckStateRef.current.orderId !== pendingSuccessOrderId) {
      successCheckStateRef.current = {
        orderId: pendingSuccessOrderId,
        attempts: 0,
        lastCheckAt: 0,
      };
    }

    const reveal = (): void => {
      if (cancelled) {
        return;
      }
      setPendingSuccessOrderId(null);
      openSuccessPopup();
    };

    const scheduleRetry = (): void => {
      if (
        cancelled ||
        successCheckStateRef.current.attempts >= 12 ||
        retryTimer !== null
      ) {
        return;
      }
      const elapsed = Date.now() - successCheckStateRef.current.lastCheckAt;
      retryTimer = setTimeout(
        () => {
          retryTimer = null;
          void check();
        },
        Math.max(0, 30_000 - elapsed),
      );
    };

    const check = async (force = false): Promise<void> => {
      if (cancelled || checking) {
        return;
      }
      if (
        orders.some((order) => order.razorpayOrderId === pendingSuccessOrderId)
      ) {
        reveal();
        return;
      }
      const elapsed = Date.now() - successCheckStateRef.current.lastCheckAt;
      if (
        !force &&
        successCheckStateRef.current.lastCheckAt > 0 &&
        elapsed < 30_000
      ) {
        scheduleRetry();
        return;
      }
      checking = true;
      successCheckStateRef.current.attempts += 1;
      successCheckStateRef.current.lastCheckAt = Date.now();
      try {
        const token = await session.getIdToken();
        if (token) {
          const response = await listOrders(token);
          if (
            !cancelled &&
            response.orders.some(
              (order) => order.razorpayOrderId === pendingSuccessOrderId,
            )
          ) {
            reveal();
            return;
          }
        }
      } catch {
        // Keep the pending confirmation and retry at a slower interval.
      } finally {
        checking = false;
      }
      scheduleRetry();
    };

    const onReturn = (): void => {
      if (
        typeof document === 'undefined' ||
        document.visibilityState === 'visible'
      ) {
        if (retryTimer !== null) {
          clearTimeout(retryTimer);
          retryTimer = null;
        }
        void check(true);
      }
    };

    void check();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onReturn);
      window.addEventListener('focus', onReturn);
    }
    return () => {
      cancelled = true;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onReturn);
        window.removeEventListener('focus', onReturn);
      }
    };
  }, [openSuccessPopup, orders, pendingSuccessOrderId, session]);

  const { setPendingConfirmOrderId } = usePaymentTracking({
    orders,
    refreshOrders,
    onPaidConfirmed: armSuccessPopup,
  });

  const handleWebViewResult = useCallback((result: CheckoutResult) => {
    webviewResolveRef.current?.(result);
    webviewResolveRef.current = null;
    setWebviewCheckout(null);
  }, []);

  function showErrorPopup(title: string, message: string): void {
    setPaymentPopup({ variant: 'error', title, message });
  }

  async function settleResidualCheckoutResult(
    checkoutSession: CheckoutSession,
    token: string,
    popup: ResidualPopupStrings,
  ): Promise<void> {
    const resolved = await resolveCheckoutSession(checkoutSession, token);

    if (resolved === 'paid') {
      await clearPendingPayment();
      cart.reset();
      refreshOrders();
      armSuccessPopup(checkoutSession.razorpayOrderId);
      return;
    }

    if (resolved === 'not_paid') {
      await clearPendingPayment();
      refreshOrders();
      showErrorPopup(popup.notPaidTitle, popup.notPaidMessage);
      return;
    }

    setPendingConfirmOrderId(checkoutSession.razorpayOrderId);
    refreshOrders();
    showErrorPopup(popup.unresolvedTitle, popup.unresolvedMessage);
  }

  async function handlePlaceOrder(): Promise<void> {
    if (placing || totals.totalItems === 0) {
      return;
    }

    successAmountRef.current = totals.formattedTotal;
    setPlacing(true);
    setRazorpayActive(false);
    setCheckingPaymentStatus(false);

    try {
      const token = await session.getIdToken();

      if (!token) {
        showErrorPopup(
          strings.payments.signInRequiredTitle,
          strings.payments.signInRequired,
        );
        return;
      }

      let checkoutSession: CheckoutSession;

      try {
        checkoutSession = await createCheckoutSession(
          lines.map((line) => ({
            itemId: line.id,
            quantity: line.qty,
          })),
          token,
          cart.cookingRequest,
        );
      } catch {
        showErrorPopup(
          strings.payments.checkoutFailedTitle,
          strings.payments.checkoutFailed,
        );
        return;
      }

      successAmountRef.current = checkoutSession.displayTotal;

      setPendingConfirmOrderId(null);
      await storePendingPayment(checkoutSession.razorpayOrderId);

      let result: CheckoutResult;

      if (Platform.OS === 'android' && !isNativeRazorpayAvailable()) {
        result = await new Promise<CheckoutResult>((resolve) => {
          webviewResolveRef.current = resolve;

          setWebviewCheckout({
            session: checkoutSession,
            resolve,
          });
        });

        setWebviewCheckout(null);
        webviewResolveRef.current = null;
      } else {
        result = await openCheckout(checkoutSession, {
          onOpen: () => setRazorpayActive(true),
          onDismiss: () => {
            setRazorpayActive(false);
            setCheckingPaymentStatus(true);
          },
        });
      }

      if (result.kind === 'cancelled') {
        setCheckingPaymentStatus(true);
        await settleResidualCheckoutResult(checkoutSession, token, {
          notPaidTitle: strings.payments.paymentCancelledTitle,
          notPaidMessage: strings.payments.paymentCancelled,
          unresolvedTitle: strings.payments.paymentCancelledTitle,
          unresolvedMessage: strings.payments.paymentCancelled,
        });
        return;
      }

      if (result.kind === 'failed') {
        await clearPendingPayment();
        showErrorPopup(
          strings.payments.paymentFailedTitle,
          result.message || strings.payments.paymentFailed,
        );
        refreshOrders();
        return;
      }

      if (result.kind === 'unconfirmed') {
        setCheckingPaymentStatus(true);
        await settleResidualCheckoutResult(checkoutSession, token, {
          notPaidTitle: strings.payments.paymentNotCompletedTitle,
          notPaidMessage: strings.payments.paymentNotCompleted,
          unresolvedTitle: strings.payments.paymentNotCompletedTitle,
          unresolvedMessage: strings.payments.paymentNotCompleted,
        });
        return;
      }

      try {
        setProcessingOrder(true);

        await setCart(cart.quantities).catch(() => undefined);

        const fcmToken = await getDeviceFCMToken();

        await confirmAndCreateOrder(
          {
            ...result.confirmation,
            customerName: ownContact?.name,
            customerPhone: ownContact?.phone,
            fcmToken: fcmToken ?? undefined,
          },
          token,
        );
      } catch {
        setProcessingOrder(false);
        setPendingConfirmOrderId(checkoutSession.razorpayOrderId);
        refreshOrders();
        armSuccessPopup(checkoutSession.razorpayOrderId);
        cart.reset();
        return;
      }

      await clearPendingPayment();
      cart.reset();
      refreshOrders();
      setProcessingOrder(false);
      openSuccessPopup();
    } finally {
      setPlacing(false);
      setRazorpayActive(false);
      setCheckingPaymentStatus(false);
    }
  }

  return {
    placing,
    razorpayActive,
    checkingPaymentStatus,
    processingOrder,
    webviewCheckout,
    paymentPopup,
    closePaymentPopup,
    handlePlaceOrder,
    handleWebViewResult,
    clearProcessing,
  };
}
