import { useRef, useState } from 'react';

import strings from '../../../constants/strings.json';
import { ApiError } from '../../../services/api/apiClient';
import { useFeatureFlags } from '../../../services/featureFlags/FeatureFlagsContext';
import { useSession } from '../../auth/context/SessionContext';
import { interpolateOrderAmount } from '../services/formatOrderAmount';
import { cancelOwnOrder } from '../services/ordersApi';
import { optimisticallySetUserOrderStatus } from '../services/userOrdersStorage';
import type { OrderSummary } from '../types';

interface UseCustomerCancelOptions {
  refreshOrders: () => void;
}

export function useCustomerCancel({
  refreshOrders,
}: UseCustomerCancelOptions): {
  cancelEnabled: boolean;
  pendingCancelOrder: OrderSummary | null;
  cancellingOrderId: string | null;
  notice: string | null;
  requestCancel: (order: OrderSummary) => void;
  dismissCancel: () => void;
  confirmCancel: () => Promise<void>;
} {
  const session = useSession();
  const { flags } = useFeatureFlags();
  const inFlightRef = useRef(false);

  const [pendingCancelOrder, setPendingCancelOrder] =
    useState<OrderSummary | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);

  function requestCancel(order: OrderSummary): void {
    if (!flags.refundFeature || order.status !== 'Confirmed') {
      return;
    }
    setNotice(null);
    setPendingCancelOrder(order);
  }

  function dismissCancel(): void {
    setPendingCancelOrder(null);
  }

  async function confirmCancel(): Promise<void> {
    const order = pendingCancelOrder;
    if (!order) {
      return;
    }
    if (!session.uid || inFlightRef.current) {
      setPendingCancelOrder(null);
      return;
    }
    inFlightRef.current = true;
    setNotice(null);
    setCancellingOrderId(order.orderId);
    try {
      const token = await session.getIdToken();
      if (!token) {
        setNotice(strings.orders.cancelFailed);
        return;
      }
      try {
        const result = await cancelOwnOrder(token, order.orderId);
        const refundAmountPaise =
          result.order.refundAmountPaise ?? order.amountPaise;
        setNotice(
          result.order.refundStatus === 'pending'
            ? interpolateOrderAmount(
                strings.orders.cancelRefundUnconfirmed,
                refundAmountPaise,
              )
            : interpolateOrderAmount(strings.orders.cancelRequested, refundAmountPaise),
        );
        await optimisticallySetUserOrderStatus(order.orderId, 'Cancelled');
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.code === 'NOT_FOUND') {
            await optimisticallySetUserOrderStatus(order.orderId, 'Cancelled');
          } else if (err.code === 'CONFLICT' || err.code === 'FORBIDDEN') {
            setNotice(strings.orders.cancelNotAllowed);
          } else if (err.code === 'UNPROCESSABLE') {
            setNotice(
              interpolateOrderAmount(strings.orders.cancelUnrefundable, order.amountPaise),
            );
          } else {
            setNotice(strings.orders.cancelFailed);
          }
        } else {
          setNotice(strings.orders.cancelFailed);
        }
      } finally {
        refreshOrders();
      }
    } finally {
      inFlightRef.current = false;
      setCancellingOrderId(null);
      setPendingCancelOrder(null);
    }
  }

  return {
    cancelEnabled: flags.refundFeature,
    pendingCancelOrder,
    cancellingOrderId,
    notice,
    requestCancel,
    dismissCancel,
    confirmCancel,
  };
}
