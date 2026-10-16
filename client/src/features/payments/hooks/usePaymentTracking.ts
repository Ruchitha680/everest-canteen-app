import { useEffect, useState } from 'react';

import strings from '../../../constants/strings.json';
import { logger } from '../../../utils/logger';
import { useSession } from '../../auth/context/SessionContext';
import { useCart } from '../../cart/context/CartContext';
import { useToast } from '../../toast/context/ToastContext';
import { resolvePaymentStatus } from '../services/paymentsApi';
import {
  clearPendingPayment,
  readPendingPayment,
} from '../services/pendingPaymentStorage';

interface UsePaymentTrackingOptions {
  refreshOrders: () => void;
  onPaidConfirmed: (razorpayOrderId: string) => void;
}

const PAYMENT_STATUS_CHECK_FAILED_KEY = 'payment-status-check-failed';

export function usePaymentTracking({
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

  useEffect(() => {
    let cancelled = false;

    const reconcile = async (showSuccessPopup: boolean) => {
      const razorpayOrderId = await readPendingPayment();
      if (!razorpayOrderId || cancelled) {
        return;
      }

      let token: string | null = null;
      try {
        token = await session.getIdToken();
      } catch {
        token = null;
      }
      if (!token || cancelled) {
        return;
      }

      try {
        const response = await resolvePaymentStatus(razorpayOrderId, token);
        if (!cancelled && response.paid) {
          await clearPendingPayment();
          setPendingConfirmOrderId(null);
          cart.reset();
          refreshOrders();
          if (showSuccessPopup) {
            onPaidConfirmed(razorpayOrderId);
          }
        }
      } catch (error) {
        logger.warn(
          `Payment status check failed for order "${razorpayOrderId}"`,
          error,
        );
        // Only the first, mount-time run tells the user anything; the
        // visibilitychange runs stay quiet so the popup never repeats.
        if (showSuccessPopup) {
          toast.show(strings.payments.paymentStatusCheckFailed, {
            header: strings.payments.paymentStatusCheckFailedTitle,
            type: 'warning',
            mergeKey: PAYMENT_STATUS_CHECK_FAILED_KEY,
          });
        }
      }
    };

    void reconcile(true);

    if (typeof document !== 'undefined') {
      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          void reconcile(false);
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      return () => {
        cancelled = true;
        document.removeEventListener('visibilitychange', onVisibilityChange);
      };
    }

    return () => {
      cancelled = true;
    };
  }, [session, cart, refreshOrders, onPaidConfirmed]);

  useEffect(() => {
    if (!pendingConfirmOrderId) {
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    const MAX_ATTEMPTS = 36;
    const INTERVAL_MS = 5000;

    const poll = async () => {
      if (cancelled) {
        return;
      }

      let token: string | null = null;
      try {
        token = await session.getIdToken();
      } catch {
        token = null;
      }
      if (!token) {
        if (attempts < MAX_ATTEMPTS) {
          timer = setTimeout(poll, INTERVAL_MS);
        }
        return;
      }

      const response = await resolvePaymentStatus(
        pendingConfirmOrderId,
        token,
      ).catch(() => undefined);
      if (response && !cancelled && response.paid) {
        setPendingConfirmOrderId(null);
        void clearPendingPayment();
        cart.reset();
        refreshOrders();
        return;
      }

      if (cancelled) {
        return;
      }
      attempts += 1;
      if (attempts < MAX_ATTEMPTS) {
        timer = setTimeout(poll, INTERVAL_MS);
      }
    };

    timer = setTimeout(poll, 2500);

    return () => {
      cancelled = true;
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [pendingConfirmOrderId, session, cart, refreshOrders]);

  return { setPendingConfirmOrderId };
}
