import { useEffect, useState } from 'react';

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

  useEffect(() => {
    let cancelled = false;

    const reconcile = async () => {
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
          onPaidConfirmed(razorpayOrderId);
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
      }
    };

    void reconcile();

    return () => {
      cancelled = true;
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

    setPendingConfirmOrderId(null);
    void clearPendingPayment();
    cart.reset();
    refreshOrders();
  }, [pendingConfirmOrderId, orders, cart, refreshOrders]);

  return { setPendingConfirmOrderId };
}
