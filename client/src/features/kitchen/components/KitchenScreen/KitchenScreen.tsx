import {
  LayoutAnimation,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useRef, useState, useMemo, useEffect } from 'react';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { ApiError } from '../../../../services/api/apiClient';
import {
  OrderCard,
  type OrderCardTestIds,
} from '../../../orders/components/OrderCard/OrderCard';
import type { OrderSummary } from '../../../orders/types';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { useKitchenQueue } from '../../hooks/useKitchenQueue';
import {
  fetchCompletedKitchenQueue,
  markOrderDone,
} from '../../services/kitchenApi';
import { optimisticallyRemoveOrder } from '../../services/kitchenQueueStorage';
import { createSegmentOverrides, createStyles } from './KitchenScreen.styles';
import {
  resolveContactsViaApi,
  type UserContact,
} from '../../../tickets/services/userNameResolver';

const CONVERGED_CODES = new Set(['CONFLICT', 'NOT_FOUND']);

/** Minimum time the "Marking…" state stays visible so the action is felt. */
const MIN_MARK_DONE_VISIBLE_MS = 500;
type QueueTab = 'ongoing' | 'delivered';

const QUEUE_TABS: QueueTab[] = ['ongoing', 'delivered'];

export function KitchenScreen({ isCompact = false }: { isCompact?: boolean }) {
  const session = useSession();
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = createStyles(theme, isCompact, { scale: responsive.scale });
  const segmentStyles = useMemo(() => createSegmentOverrides(theme), [theme]);
  const inFlightRef = useRef<Set<string>>(new Set());

  useAndroidBackToMenu(session.role);

  const [notice, setNotice] = useState<string | null>(null);
  const [queueTab, setQueueTab] = useState<QueueTab>('ongoing');
  const [doneOrders, setDoneOrders] = useState<OrderSummary[]>([]);
  const [localDone, setLocalDone] = useState<OrderSummary[]>([]);
  const [doneRefresh, setDoneRefresh] = useState(0);
  const [markingInProgress, setMarkingInProgress] = useState<Set<string>>(
    () => new Set(),
  );

  /** Animates the queue/delivered lists when an order moves between statuses. */
  function animateListChange(): void {
    if (Platform.OS === 'android') {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
  }

  /** Marks an order as being processed so its button shows "Marking…". */
  function beginMarking(orderId: string): void {
    setMarkingInProgress((prev) => new Set(prev).add(orderId));
  }

  /** Marks an order as no longer being processed. */
  function endMarking(orderId: string): void {
    setMarkingInProgress((prev) => {
      if (!prev.has(orderId)) {
        return prev;
      }
      const next = new Set(prev);
      next.delete(orderId);
      return next;
    });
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

  const deliveredList = useMemo(() => {
    // Only genuinely completed orders may appear under Delivered, even if a
    // stale or misbehaving backend slips pending rows into the history call.
    const completed = [...doneOrders, ...localDone].filter(
      (order) => order.status === 'Done',
    );
    const seen = new Set<string>();
    const merged: OrderSummary[] = [];
    for (const entry of completed) {
      if (!seen.has(entry.orderId)) {
        seen.add(entry.orderId);
        merged.push(entry);
      }
    }
    return merged.sort((a, b) => {
      if (a.createdAt !== b.createdAt) {
        return a.createdAt < b.createdAt ? 1 : -1;
      }
      return a.orderId < b.orderId ? 1 : a.orderId > b.orderId ? -1 : 0;
    });
  }, [doneOrders, localDone]);

  const { orders: queue, refresh } = useKitchenQueue(() =>
    session.getIdToken(),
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

  // Stable per-order testID objects so the memoized OrderCard skips
  // re-renders when only unrelated state changes.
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
          } satisfies OrderCardTestIds,
        ]),
      ),
    [deliveredList],
  );

  async function handleMarkDone(order: OrderSummary): Promise<void> {
    if (!session.uid || inFlightRef.current.has(order.orderId)) {
      return;
    }
    inFlightRef.current.add(order.orderId);
    setNotice(null);
    beginMarking(order.orderId);
    try {
      // Keep the "Marking…" button visible long enough to feel the action,
      // even if the API settles instantly.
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
        // Success: animate the card out of the pending queue and into the
        // delivered list. The shared channel confirms shortly; stay removed.
        animateListChange();
        await optimisticallyRemoveOrder(order.orderId);
        markDoneLocally(result.order ?? { ...order, status: 'Done' });
      } catch (err) {
        const code = err instanceof ApiError ? err.code : ('NETWORK' as const);
        // CONFLICT/NOT_FOUND mean the order already left the queue
        // (converged by a sibling action) — treat as silently done.
        if (CONVERGED_CODES.has(code)) {
          await waitForFeedback();
          animateListChange();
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

  if (!session.uid || !isRole(session.role)) {
    return (
      <View style={styles.screen} testID="kitchen-sign-in-required">
        <Text style={styles.notice}>{strings.kitchen.signInRequired}</Text>
      </View>
    );
  }
  const role = session.role;

  if (role !== 'chef') {
    return (
      <View style={styles.screen} testID="kitchen-access-denied">
        <Text style={styles.notice}>{strings.kitchen.accessDenied}</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.body}>
        <View style={styles.headerBar} testID="kitchen-filter-bar">
          <SegmentedToggle
            options={QUEUE_TABS.map((tab) => ({
              key: tab,
              label: strings.orders[tab],
            }))}
            activeKey={queueTab}
            onChange={(key) => setQueueTab(key as QueueTab)}
            styleOverrides={segmentStyles}
            testIDPrefix="kitchen-tab"
          />
        </View>
        <ScrollView
          key={queueTab}
          style={styles.list}
          showsVerticalScrollIndicator={false}
          testID={
            queueTab === 'delivered'
              ? 'kitchen-delivered-list'
              : 'kitchen-queue-list'
          }
        >
          {queueTab === 'delivered' ? (
            <>
              <Text style={styles.heading} testID="kitchen-delivered-heading">
                {strings.orders.delivered}
              </Text>
              {doneOrders.length === 0 && deliveredList.length === 0 ? (
                <View
                  style={[styles.emptyShell, styles.emptyCard]}
                  testID="kitchen-delivered-empty"
                >
                  <Text style={styles.emptyText}>
                    {strings.orders.deliveredEmpty}
                  </Text>
                </View>
              ) : (
                deliveredList.map((order) => (
                  <OrderCard
                    key={order.orderId}
                    order={order}
                    contact={contacts.get(order.uid)}
                    testIDs={deliveredTestIds.get(order.orderId)}
                  />
                ))
              )}
            </>
          ) : (
            <>
              <Text style={styles.heading}>{strings.kitchen.title}</Text>
              {notice !== null ? (
                <Text style={styles.notice} testID="kitchen-notice">
                  {notice}
                </Text>
              ) : null}
              {queue.length === 0 ? (
                <View
                  style={[styles.emptyShell, styles.emptyCard]}
                  testID="kitchen-empty"
                >
                  <Text style={styles.emptyText}>{strings.kitchen.empty}</Text>
                </View>
              ) : (
                queue.map((order) => (
                  <OrderCard
                    key={order.orderId}
                    order={order}
                    contact={contacts.get(order.uid)}
                    onMarkDone={() => void handleMarkDone(order)}
                    markingDone={markingInProgress.has(order.orderId)}
                    testIDs={queueTestIds.get(order.orderId)}
                  />
                ))
              )}
            </>
          )}
        </ScrollView>
      </View>
    </View>
  );
}
