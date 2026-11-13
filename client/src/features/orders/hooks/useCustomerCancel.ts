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
  canCancel: (order: OrderSummary) => boolean;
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

  function canCancel(order: OrderSummary): boolean {
    return flags.refundFeature && order.status === 'Confirmed';
  }

  function requestCancel(order: OrderSummary): void {
    if (!canCancel(order)) {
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
    setPendingCancelOrder(null);
    setCancellingOrderId(order.orderId);
    try {
      const token = await session.getIdToken();
      if (!token) {
        setNotice(strings.orders.cancelFailed);
        return;
      }
      try {
        await cancelOwnOrder(token, order.orderId);
        await optimisticallySetUserOrderStatus(order.orderId, 'Cancelled');
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.code === 'NOT_FOUND') {
            await optimisticallySetUserOrderStatus(order.orderId, 'Cancelled');
          } else if (err.code === 'CONFLICT' || err.code === 'FORBIDDEN') {
            setNotice(strings.orders.cancelNotAllowed);
          } else if (err.code === 'UNPROCESSABLE') {
            setNotice(
              interpolateOrderAmount(
                strings.orders.cancelUnrefundable,
                order.amountPaise,
              ),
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
    }
  }

  return {
    cancelEnabled: flags.refundFeature,
    pendingCancelOrder,
    cancellingOrderId,
    notice,
    canCancel,
    requestCancel,
    dismissCancel,
    confirmCancel,
  };
}
