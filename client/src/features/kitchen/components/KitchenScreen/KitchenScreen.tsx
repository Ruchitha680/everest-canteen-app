import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useRef, useState, useMemo, useEffect } from 'react';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { AppHeader } from '../../../menu/components/AppHeader/AppHeader';
import { BottomTabBar } from '../../../menu/components/BottomTabBar/BottomTabBar';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { ApiError } from '../../../../services/api/apiClient';
import { OrderCard } from '../../../orders/components/OrderCard/OrderCard';
import type { OrderSummary } from '../../../orders/types';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { useKitchenQueue } from '../../hooks/useKitchenQueue';
import {
  fetchCompletedKitchenQueue,
  markOrderDone,
} from '../../services/kitchenApi';
import {
  optimisticallyRemoveOrder,
  restoreOrder,
} from '../../services/kitchenQueueStorage';
import { createSegmentOverrides, createStyles } from './KitchenScreen.styles';
import {
  resolveContactsViaApi,
  type UserContact,
} from '../../../tickets/services/userNameResolver';
import { useTicketsData } from '../../../tickets/context/TicketsDataContext';

const CONVERGED_CODES = new Set(['CONFLICT', 'NOT_FOUND']);

type QueueTab = 'ongoing' | 'delivered';

const QUEUE_TABS: QueueTab[] = ['ongoing', 'delivered'];

export function KitchenScreen({ isCompact = false }: { isCompact?: boolean }) {
  const session = useSession();
  const theme = useTheme();
  const styles = createStyles(theme, isCompact);
  const segmentStyles = useMemo(() => createSegmentOverrides(theme), [theme]);
  const router = useRouter();
  const { chefHasUnseenTickets } = useTicketsData();
  const inFlightRef = useRef<Set<string>>(new Set());

  useAndroidBackToMenu(session.role);

  const [notice, setNotice] = useState<string | null>(null);
  const [queueTab, setQueueTab] = useState<QueueTab>('ongoing');
  const [doneOrders, setDoneOrders] = useState<OrderSummary[]>([]);
  const [localDone, setLocalDone] = useState<OrderSummary[]>([]);
  const [doneRefresh, setDoneRefresh] = useState(0);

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
  }, [queueTab, session, doneRefresh]);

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
  }, [queue, session]);

  async function handleMarkDone(order: OrderSummary): Promise<void> {
    if (!session.uid || inFlightRef.current.has(order.orderId)) {
      return;
    }
    inFlightRef.current.add(order.orderId);
    setNotice(null);
    try {
      const removed = await optimisticallyRemoveOrder(order.orderId);
      refresh();

      const token = await session.getIdToken();
      if (!token) {
        if (removed) {
          await restoreOrder(removed);
        }
        refresh();
        setNotice(strings.kitchen.signInRequired);
        return;
      }

      try {
        const result = await markOrderDone(token, order.orderId);
        markDoneLocally(result.order ?? { ...order, status: 'Done' });
        // Success: the shared channel confirms shortly; stay removed.
      } catch (err) {
        const code = err instanceof ApiError ? err.code : ('NETWORK' as const);
        if (!CONVERGED_CODES.has(code)) {
          if (removed) {
            await restoreOrder(removed);
          }
          setNotice(
            code === 'UNAUTHORIZED'
              ? strings.kitchen.signInRequired
              : code === 'FORBIDDEN'
                ? strings.kitchen.accessDenied
                : strings.kitchen.markDoneFailed,
          );
        } else if (code === 'CONFLICT') {
          markDoneLocally({ ...order, status: 'Done' });
        }
      } finally {
        refresh();
        setDoneRefresh((count) => count + 1);
      }
    } finally {
      inFlightRef.current.delete(order.orderId);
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

  function handleTabSelect(tab: 'menu' | 'orders' | 'tickets'): void {
    if (tab === 'orders') {
      return;
    }
    router.push(`/${tab}`);
  }

  return (
    <View style={styles.screen}>
      <AppHeader
        role={role}
        isCompact={isCompact}
        activeTab="orders"
        onSelectTab={handleTabSelect}
        ordersDot={false}
        ticketsDot={chefHasUnseenTickets}
      />

      <View style={styles.body}>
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
        {queueTab === 'delivered' ? (
          <ScrollView
            style={styles.list}
            testID="kitchen-delivered-list"
            showsVerticalScrollIndicator={false}
          >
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
                  testIDs={{
                    root: `kitchen-order-${order.orderId}`,
                    status: `kitchen-status-${order.orderId}`,
                    amount: `kitchen-amount-${order.orderId}`,
                  }}
                />
              ))
            )}
          </ScrollView>
        ) : (
          <ScrollView
            style={styles.list}
            testID="kitchen-queue-list"
            showsVerticalScrollIndicator={false}
          >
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
                  testIDs={{
                    root: `kitchen-order-${order.orderId}`,
                    status: `kitchen-status-${order.orderId}`,
                    amount: `kitchen-amount-${order.orderId}`,
                    markDone: `mark-done-${order.orderId}`,
                  }}
                />
              ))
            )}
          </ScrollView>
        )}
      </View>

      {isCompact ? (
        <View style={styles.bottomBar}>
          <BottomTabBar
            activeTab="orders"
            onSelect={handleTabSelect}
            ticketsDot={chefHasUnseenTickets}
          />
        </View>
      ) : null}
    </View>
  );
}
