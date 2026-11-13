import { useEffect, useMemo, useRef, useState } from 'react';
import strings from '../../../constants/strings.json';
import { ApiError } from '../../../services/api/apiClient';
import { useFeatureFlags } from '../../../services/featureFlags/FeatureFlagsContext';
import { useSession } from '../../auth/context/SessionContext';
import type { OrderCardTestIds } from '../../orders/components/OrderCard/OrderCard';
import type { OrderSummary } from '../../orders/types';
import type { ChefCancellationReason } from '../types';
import { compareNewestFirst } from '../../orders/services/compareNewestFirst';
import {
  dedupeOrders,
  isCancelledOrder,
  isDeliveredOrder,
  isKitchenOngoingOrder,
} from '../../orders/services/orderTabs';
import {
  resolveContactsViaApi,
  type UserContact,
} from '../../tickets/services/userNameResolver';
import { useKitchenQueue } from './useKitchenQueue';
import {
  acceptOrder,
  cancelOrder,
  fetchCancelledKitchenQueue,
  fetchCompletedKitchenQueue,
  markOrderDone,
} from '../services/kitchenApi';
import {
  optimisticallyRemoveOrder,
  optimisticallySetOrderStatus,
} from '../services/kitchenQueueStorage';

const CONVERGED_CODES = new Set(['CONFLICT', 'NOT_FOUND']);

const MIN_MARK_DONE_VISIBLE_MS = 500;

export type QueueTab = 'ongoing' | 'delivered' | 'cancelled';

function useInFlightIds() {
  const [ids, setIds] = useState<Set<string>>(() => new Set());
  return {
    ids,
    begin: (id: string) => setIds((prev) => new Set(prev).add(id)),
    end: (id: string) =>
      setIds((prev) => {
        if (!prev.has(id)) {
          return prev;
        }
        const next = new Set(prev);
        next.delete(id);
        return next;
      }),
  };
}

export function useKitchenQueueScreen() {
  const session = useSession();
  const { flags } = useFeatureFlags();
  const refundFeatureEnabled = flags.refundFeature;
  const inFlightRef = useRef<Set<string>>(new Set());

  const [notice, setNotice] = useState<string | null>(null);
  const [queueTab, setQueueTab] = useState<QueueTab>('ongoing');
  const [doneOrders, setDoneOrders] = useState<OrderSummary[]>([]);
  const [localDone, setLocalDone] = useState<OrderSummary[]>([]);
  const [cancelledOrders, setCancelledOrders] = useState<OrderSummary[]>([]);
  const [doneRefresh, setDoneRefresh] = useState(0);
  const [pendingCancelOrder, setPendingCancelOrder] =
    useState<OrderSummary | null>(null);
  const marking = useInFlightIds();
  const accepting = useInFlightIds();
  const cancelling = useInFlightIds();
  const markingInProgress = marking.ids;
  const acceptingInProgress = accepting.ids;
  const cancellingInProgress = cancelling.ids;

  function beginMarking(orderId: string): void {
    marking.begin(orderId);
  }

  function endMarking(orderId: string): void {
    marking.end(orderId);
  }

  function markDoneLocally(completed: OrderSummary): void {
    setLocalDone((prev) =>
      prev.some((entry) => entry.orderId === completed.orderId)
        ? prev
        : [completed, ...prev],
    );
  }

  useEffect(() => {
    if (queueTab !== 'delivered') {
      return;
    }
    let cancelled = false;
    session
      .getIdToken()
      .then((token) => (token ? fetchCompletedKitchenQueue(token) : null))
      .then((response) => {
        if (!cancelled && response) {
          setDoneOrders(response.orders);
          setLocalDone((prev) =>
            prev.filter(
              (entry) =>
                !response.orders.some(
                  (remote) => remote.orderId === entry.orderId,
                ),
            ),
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [queueTab, session.user?.uid, doneRefresh]);

  useEffect(() => {
    if (queueTab !== 'cancelled') {
      return;
    }
    let cancelled = false;
    session
      .getIdToken()
      .then((token) => (token ? fetchCancelledKitchenQueue(token) : null))
      .then((response) => {
        if (!cancelled && response) {
          setCancelledOrders(response.orders);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [queueTab, session.user?.uid]);

  const deliveredList = useMemo(
    () =>
      dedupeOrders(
        [...doneOrders, ...localDone].filter((order) =>
          isDeliveredOrder(order),
        ),
      ).sort(compareNewestFirst),
    [doneOrders, localDone],
  );

  const { orders: rawQueue, refresh } = useKitchenQueue(refundFeatureEnabled);

  const queue = useMemo(
    () => rawQueue.filter(isKitchenOngoingOrder),
    [rawQueue],
  );

  const [contacts, setContacts] = useState<Map<string, UserContact>>(
    () => new Map(),
  );

  useEffect(() => {
    const uids = [...new Set(queue.map((order) => order.uid).filter(Boolean))];
    if (uids.length === 0 || !session.uid) {
      setContacts(new Map());
      return;
    }
    let cancelled = false;
    session
      .getIdToken()
      .then((token) => (token ? resolveContactsViaApi(uids, token) : null))
      .then((resolved) => {
        if (!cancelled && resolved) {
          setContacts(resolved);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [queue, session.user?.uid]);

  const queueTestIds = useMemo(
    () =>
      new Map(
        queue.map((order) => [
          order.orderId,
          {
            root: `kitchen-order-${order.orderId}`,
            status: `kitchen-status-${order.orderId}`,
            amount: `kitchen-amount-${order.orderId}`,
            markDone: `mark-done-${order.orderId}`,
            accept: `accept-order-${order.orderId}`,
            cancel: `cancel-order-${order.orderId}`,
            cookingRequest: `kitchen-cooking-request-${order.orderId}`,
          } satisfies OrderCardTestIds,
        ]),
      ),
    [queue],
  );

  const deliveredTestIds = useMemo(
    () =>
      new Map(
        deliveredList.map((order) => [
          order.orderId,
          {
            root: `kitchen-order-${order.orderId}`,
            status: `kitchen-status-${order.orderId}`,
            amount: `kitchen-amount-${order.orderId}`,
            cookingRequest: `kitchen-cooking-request-${order.orderId}`,
          } satisfies OrderCardTestIds,
        ]),
      ),
    [deliveredList],
  );

  const cancelledList = useMemo(
    () =>
      dedupeOrders(cancelledOrders.filter(isCancelledOrder)).sort(
        compareNewestFirst,
      ),
    [cancelledOrders],
  );

  const cancelledTestIds = useMemo(
    () =>
      new Map(
        cancelledList.map((order) => [
          order.orderId,
          {
            root: `kitchen-order-${order.orderId}`,
            status: `kitchen-status-${order.orderId}`,
            amount: `kitchen-amount-${order.orderId}`,
          } satisfies OrderCardTestIds,
        ]),
      ),
    [cancelledList],
  );

  async function handleMarkDone(order: OrderSummary): Promise<void> {
    if (!session.uid || inFlightRef.current.has(order.orderId)) {
      return;
    }
    inFlightRef.current.add(order.orderId);
    setNotice(null);
    beginMarking(order.orderId);
    try {
      const startedAt = Date.now();
      const waitForFeedback = async () => {
        const elapsed = Date.now() - startedAt;
        if (elapsed < MIN_MARK_DONE_VISIBLE_MS) {
          await new Promise((resolve) =>
            setTimeout(resolve, MIN_MARK_DONE_VISIBLE_MS - elapsed),
          );
        }
      };

      const token = await session.getIdToken();
      if (!token) {
        setNotice(strings.kitchen.signInRequired);
        return;
      }

      try {
        const result = await markOrderDone(token, order.orderId);
        await waitForFeedback();
        await optimisticallyRemoveOrder(order.orderId);
        markDoneLocally(result.order ?? { ...order, status: 'Done' });
      } catch (err) {
        const code = err instanceof ApiError ? err.code : ('NETWORK' as const);
        if (CONVERGED_CODES.has(code)) {
          await waitForFeedback();
          await optimisticallyRemoveOrder(order.orderId);
          markDoneLocally({ ...order, status: 'Done' });
        } else {
          setNotice(
            code === 'UNAUTHORIZED'
              ? strings.kitchen.signInRequired
              : code === 'FORBIDDEN'
                ? strings.kitchen.accessDenied
                : strings.kitchen.markDoneFailed,
          );
        }
      } finally {
        refresh();
        setDoneRefresh((count) => count + 1);
      }
    } finally {
      inFlightRef.current.delete(order.orderId);
      endMarking(order.orderId);
    }
  }

  function noticeForError(code: string, fallback: string): string {
    if (code === 'UNAUTHORIZED') {
      return strings.kitchen.signInRequired;
    }
    if (code === 'FORBIDDEN') {
      return strings.kitchen.accessDenied;
    }
    return fallback;
  }

  async function handleAccept(order: OrderSummary): Promise<void> {
    if (!refundFeatureEnabled) {
      return;
    }
    if (order.status !== 'Confirmed') {
      return;
    }
    if (!session.uid || inFlightRef.current.has(order.orderId)) {
      return;
    }
    inFlightRef.current.add(order.orderId);
    setNotice(null);
    accepting.begin(order.orderId);
    try {
      const token = await session.getIdToken();
      if (!token) {
        setNotice(strings.kitchen.signInRequired);
        return;
      }
      try {
        await acceptOrder(token, order.orderId);
        await optimisticallySetOrderStatus(order.orderId, 'Accepted');
      } catch (err) {
        const code = err instanceof ApiError ? err.code : ('NETWORK' as const);
        if (CONVERGED_CODES.has(code)) {
          await optimisticallySetOrderStatus(order.orderId, 'Accepted');
        } else {
          setNotice(noticeForError(code, strings.kitchen.acceptFailed));
        }
      } finally {
        refresh();
      }
    } finally {
      inFlightRef.current.delete(order.orderId);
      accepting.end(order.orderId);
      setNotice((current) =>
        current === strings.kitchen.actionInProgress ? null : current,
      );
    }
  }

  function requestCancel(order: OrderSummary): void {
    if (!refundFeatureEnabled || order.status !== 'Confirmed') {
      return;
    }
    if (inFlightRef.current.has(order.orderId)) {
      setNotice(strings.kitchen.actionInProgress);
      return;
    }
    setNotice(null);
    setPendingCancelOrder(order);
  }

  function dismissCancel(): void {
    setPendingCancelOrder(null);
  }

  async function confirmCancel(
    cancellationReason?: ChefCancellationReason,
  ): Promise<void> {
    const order = pendingCancelOrder;
    if (!order || !cancellationReason) {
      return;
    }
    if (inFlightRef.current.has(order.orderId)) {
      setNotice(strings.kitchen.actionInProgress);
      return;
    }
    setPendingCancelOrder(null);
    if (!session.uid) {
      setNotice(strings.kitchen.signInRequired);
      return;
    }
    inFlightRef.current.add(order.orderId);
    setNotice(null);
    cancelling.begin(order.orderId);
    try {
      const token = await session.getIdToken();
      if (!token) {
        setNotice(strings.kitchen.signInRequired);
        return;
      }
      try {
        await cancelOrder(token, order.orderId, cancellationReason);
        await optimisticallySetOrderStatus(order.orderId, 'Cancelled');
      } catch (err) {
        const code = err instanceof ApiError ? err.code : ('NETWORK' as const);
        if (code === 'NOT_FOUND') {
          await optimisticallySetOrderStatus(order.orderId, 'Cancelled');
        } else if (code === 'CONFLICT') {
          setNotice(strings.kitchen.cancelNotAllowed);
        } else if (code === 'UNPROCESSABLE') {
          setNotice(strings.kitchen.cancelUnrefundable);
        } else {
          setNotice(noticeForError(code, strings.kitchen.cancelFailed));
        }
      } finally {
        refresh();
      }
    } finally {
      inFlightRef.current.delete(order.orderId);
      cancelling.end(order.orderId);
      setNotice((current) =>
        current === strings.kitchen.actionInProgress ? null : current,
      );
    }
  }

  return {
    queueTab,
    setQueueTab,
    queue,
    doneOrders,
    deliveredList,
    cancelledList,
    contacts,
    markingInProgress,
    acceptingInProgress,
    cancellingInProgress,
    refundFeatureEnabled,
    pendingCancelOrder,
    notice,
    queueTestIds,
    deliveredTestIds,
    cancelledTestIds,
    handleMarkDone,
    handleAccept,
    requestCancel,
    dismissCancel,
    confirmCancel,
  };
}
