import strings from '../../../../constants/strings.json';
import type { OrderStatus } from '../../types';

export type OrderStatusTone =
  'placed' | 'preparing' | 'delivered' | 'cancelled';

export interface OrderStatusView {
  label: string;
  tone: OrderStatusTone;
}

const STATUS_VIEW: Record<OrderStatus, OrderStatusView> = {
  Confirmed: { label: strings.orders.confirmed, tone: 'placed' },
  Accepted: { label: strings.orders.accepted, tone: 'preparing' },
  Done: { label: strings.orders.done, tone: 'delivered' },
  Cancelled: { label: strings.orders.cancelled, tone: 'cancelled' },
};

export function resolveOrderStatusView(status: OrderStatus): OrderStatusView {
  return STATUS_VIEW[status];
}

export interface OrderActionVisibility {
  showMarkDone: boolean;
  showAccept: boolean;
  showCancel: boolean;
}

interface ResolveOrderActionsInput {
  status: OrderStatus;
  refundFeatureEnabled: boolean;
  hasMarkDoneHandler: boolean;
}

export function resolveOrderActions({
  status,
  refundFeatureEnabled,
  hasMarkDoneHandler,
}: ResolveOrderActionsInput): OrderActionVisibility {
  if (status === 'Done' || status === 'Cancelled') {
    return { showMarkDone: false, showAccept: false, showCancel: false };
  }
  if (status === 'Accepted') {
    return {
      showMarkDone: hasMarkDoneHandler,
      showAccept: false,
      showCancel: false,
    };
  }
  if (refundFeatureEnabled) {
    return { showMarkDone: false, showAccept: true, showCancel: true };
  }
  return {
    showMarkDone: hasMarkDoneHandler,
    showAccept: false,
    showCancel: false,
  };
}
