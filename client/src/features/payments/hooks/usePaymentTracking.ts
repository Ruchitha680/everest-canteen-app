import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import strings from '../../../constants/strings.json';
import { logger } from '../../../utils/logger';
import { useSession } from '../../auth/context/SessionContext';
import { useCart } from '../../cart/context/CartContext';
import type { OrderSummary } from '../../orders/types';
import { useToast } from '../../toast/context/ToastContext';
import { resolvePaymentStatus } from '../services/paymentsApi';
import {
  clearPendingPayment,
  readPendingPayment,
} from '../services/pendingPaymentStorage';

interface UsePaymentTrackingOptions {
  orders: OrderSummary[];
  refreshOrders: () => void;
  onPaidConfirmed: (razorpayOrderId: string) => void;
}

const PAYMENT_STATUS_CHECK_FAILED_KEY = 'payment-status-check-failed';
const PAYMENT_RETRY_INTERVAL_MS = 30_000;
const PAYMENT_MAX_RETRIES = 12;

export function usePaymentTracking({
  orders,
  refreshOrders,
  onPaidConfirmed,
}: UsePaymentTrackingOptions): {
  setPendingConfirmOrderId: (orderId: string | null) => void;
} {
  const session = useSession();
  const cart = useCart();
  const toast = useToast();
  const [pendingConfirmOrderId, setPendingConfirmOrderId] = useState<
    string | null
  >(null);
  const pendingIdRef = useRef<string | null>(null);
  const reconcileRef = useRef<(() => void) | null>(null);

  const setPendingId = useCallback((orderId: string | null) => {
    pendingIdRef.current = orderId;
    setPendingConfirmOrderId(orderId);
    if (orderId) {
      reconcileRef.current?.();
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let checking = false;
    let attempts = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const isForeground = (): boolean =>
      Platform.OS === 'web' && typeof document !== 'undefined'
        ? document.visibilityState === 'visible'
        : AppState.currentState === 'active';

    const scheduleRetry = (): void => {
      if (
        cancelled ||
        retryTimer !== null ||
        attempts >= PAYMENT_MAX_RETRIES ||
        !pendingIdRef.current ||
        !isForeground()
      ) {
        return;
      }
      retryTimer = setTimeout(() => {
        retryTimer = null;
        void reconcile();
      }, PAYMENT_RETRY_INTERVAL_MS);
    };

    const reconcile = async () => {
      if (cancelled || checking) {
        return;
      }
      checking = true;
      attempts += 1;
      const razorpayOrderId =
        pendingIdRef.current ?? (await readPendingPayment());
      if (!razorpayOrderId || cancelled) {
        checking = false;
        return;
      }
      pendingIdRef.current = razorpayOrderId;
      setPendingConfirmOrderId(razorpayOrderId);

      let token: string | null = null;
      try {
        token = await session.getIdToken();
      } catch {
        token = null;
      }
      if (!token || cancelled) {
        checking = false;
        scheduleRetry();
        return;
      }

      try {
        const response = await resolvePaymentStatus(razorpayOrderId, token);
        if (!cancelled && response.paid) {
          await clearPendingPayment();
          pendingIdRef.current = null;
          setPendingConfirmOrderId(null);
          cart.reset();
          refreshOrders();
          onPaidConfirmed(razorpayOrderId);
        } else if (!cancelled) {
          scheduleRetry();
        }
      } catch (error) {
        logger.warn(
          `Payment status check failed for order "${razorpayOrderId}"`,
          error,
        );
        if (!cancelled) {
          toast.show(strings.payments.paymentStatusCheckFailed, {
            header: strings.payments.paymentStatusCheckFailedTitle,
            type: 'warning',
            mergeKey: PAYMENT_STATUS_CHECK_FAILED_KEY,
          });
        }
        scheduleRetry();
      } finally {
        checking = false;
      }
    };

    reconcileRef.current = () => {
      attempts = 0;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      void reconcile();
    };

    void reconcile();

    if (typeof document !== 'undefined') {
      const onReturn = (): void => {
        if (document.visibilityState === 'visible') {
          reconcileRef.current?.();
        }
      };
      document.addEventListener('visibilitychange', onReturn);
      window.addEventListener('focus', onReturn);
      return () => {
        cancelled = true;
        reconcileRef.current = null;
        document.removeEventListener('visibilitychange', onReturn);
        window.removeEventListener('focus', onReturn);
        if (retryTimer !== null) {
          clearTimeout(retryTimer);
        }
      };
    }

    let appState: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      const returning = appState !== 'active' && nextState === 'active';
      appState = nextState;
      if (returning) {
        reconcileRef.current?.();
      }
    });

    return () => {
      cancelled = true;
      reconcileRef.current = null;
      subscription.remove();
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
      }
    };
  }, [session, cart, refreshOrders, onPaidConfirmed, toast]);

  useEffect(() => {
    if (!pendingConfirmOrderId) {
      return;
    }

    const confirmed = orders.some(
      (order) => order.razorpayOrderId === pendingConfirmOrderId,
    );
    if (!confirmed) {
      return;
    }

    setPendingId(null);
    void clearPendingPayment();
    cart.reset();
    refreshOrders();
  }, [pendingConfirmOrderId, orders, cart, refreshOrders, setPendingId]);

  return { setPendingConfirmOrderId: setPendingId };
}
