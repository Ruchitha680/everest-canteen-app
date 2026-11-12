import { useCallback, useEffect, useMemo, useState } from 'react';

import { ScrollView, useWindowDimensions, View } from 'react-native';

import Animated, { FadeIn } from 'react-native-reanimated';

import {
  Redirect,
  useLocalSearchParams,
  useNavigation,
  useRouter,
} from 'expo-router';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import {
  useCart,
  type CartQuantities,
} from '../../../cart/context/CartContext';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import { SearchInput } from '../../../menu/components/SearchInput/SearchInput';
import { OrderCancellationDialog } from '../OrderCancellationDialog/OrderCancellationDialog';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { motion } from '../../../../theme/motion';

import type { OrderSummary, StatusTab } from '../../types';

import { doneOrderWithinRetention } from '../../services/orderHistory';
import { compareNewestFirst } from '../../services/compareNewestFirst';

import { OrdersBanner } from '../OrdersBanner/OrdersBanner';
import { OrdersTabList } from '../OrdersTabList/OrdersTabList';
import { PaymentResultPopup } from '../PaymentResultPopup/PaymentResultPopup';

import { useCustomerCancel } from '../../hooks/useCustomerCancel';
import { useOngoingOrders } from '../../hooks/useOngoingOrders';
import { useOrdersHistory } from '../../hooks/useOrdersHistory';
import { useOrdersStatusTab } from '../../hooks/useOrdersStatusTab';

import {
  createOrdersSegmentOverrides,
  createStyles,
} from './OrdersScreen.styles';

const STATUS_TABS: StatusTab[] = ['ongoing', 'delivered', 'cancelled'];
const TABS_COMPACT_WIDTH = 400;

function filterOrdersByQuery(orders: OrderSummary[], query: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase();

  if (!normalizedQuery) {
    return orders;
  }

  return orders.filter(
    (order) =>
      order.orderId.toLocaleLowerCase().includes(normalizedQuery) ||
      order.userName?.toLocaleLowerCase().includes(normalizedQuery) ||
      order.items.some((item) =>
        item.name.toLocaleLowerCase().includes(normalizedQuery),
      ),
  );
}

export function OrdersScreen({
  showLoadingPreview = false,
}: {
  showLoadingPreview?: boolean;
}) {
  const session = useSession();
  const theme = useTheme();
  const navigation = useNavigation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    paymentSuccess?: string;
    paymentAmount?: string;
  }>();
  const cart = useCart();
  const [paymentSuccessDismissed, setPaymentSuccessDismissed] = useState(false);
  const { width } = useWindowDimensions();
  const compactTabs = width < TABS_COMPACT_WIDTH;
  const [searchQuery, setSearchQuery] = useState('');

  const styles = useMemo(
    () => createStyles(theme, { compact: compactTabs }),
    [theme, compactTabs],
  );

  const segmentStyles = useMemo(
    () => createOrdersSegmentOverrides(theme, { compact: compactTabs }),
    [theme, compactTabs],
  );

  useAndroidBackToMenu(session.role);

  const { status: canteenStatus } = useMenuData();

  const { statusTab, setStatusTab } = useOrdersStatusTab();

  const { orders, ordersLoaded, refreshOrders } = useOrdersHistory({
    statusTab,
  });

  useEffect(
    () => navigation.addListener('focus', refreshOrders),
    [navigation, refreshOrders],
  );

  const customerCancel = useCustomerCancel({ refreshOrders });

  const { cancellingOrderId } = customerCancel;

  const { ongoingOrders } = useOngoingOrders(orders);

  const paymentSuccessPopup =
    params.paymentSuccess === 'true' && !paymentSuccessDismissed
      ? {
          variant: 'success' as const,
          title: strings.payments.paymentSuccessTitle,
          message: strings.payments.paymentSuccess,
          amount:
            typeof params.paymentAmount === 'string'
              ? params.paymentAmount
              : '',
        }
      : null;

  const closePaymentSuccessPopup = useCallback(() => {
    setPaymentSuccessDismissed(true);
    router.setParams({ paymentSuccess: undefined, paymentAmount: undefined });
    router.replace(`/orders?role=${session.role}`);
  }, [router, session.role]);

  const keepBrowsingAfterPayment = useCallback(() => {
    setPaymentSuccessDismissed(true);
    router.setParams({ paymentSuccess: undefined, paymentAmount: undefined });
    router.replace(`/menu?role=${session.role}`);
  }, [router, session.role]);

  const handleReorder = useCallback(
    (order: OrderSummary) => {
      const next: CartQuantities = {};
      for (const line of order.items) {
        next[line.itemId] = (next[line.itemId] ?? 0) + line.quantity;
      }
      cart.replace(next);
      cart.setCookingRequest('');
      const role = isRole(session.role) ? session.role : 'user';
      router.push(`/checkout?role=${role}`);
    },
    [cart, router, session.role],
  );

  const doneOrders = useMemo(() => {
    const completed = orders.filter(
      (order) => order.status === 'Done' && doneOrderWithinRetention(order),
    );

    return completed.sort(compareNewestFirst);
  }, [orders]);

  const cancelledOrders = useMemo(() => {
    const cancelled = orders.filter((order) => order.status === 'Cancelled');

    return cancelled.sort(compareNewestFirst);
  }, [orders]);

  const visibleOngoingOrders = useMemo(
    () => filterOrdersByQuery(ongoingOrders, searchQuery),
    [ongoingOrders, searchQuery],
  );
  const visibleDoneOrders = useMemo(
    () => filterOrdersByQuery(doneOrders, searchQuery),
    [doneOrders, searchQuery],
  );
  const visibleCancelledOrders = useMemo(
    () => filterOrdersByQuery(cancelledOrders, searchQuery),
    [cancelledOrders, searchQuery],
  );
  const searchPlaceholder =
    ordersLoaded && ongoingOrders.length === 0
      ? strings.orders.searchByOrderOrEmployeePlaceholder
      : strings.orders.searchPlaceholder;
  const searchEmptyMessage = searchQuery.trim()
    ? strings.orders.searchNoResults
    : null;

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <View style={styles.screen}>
      <View style={styles.body}>
        <View style={styles.headerBar} testID="orders-filter-bar">
          <SearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={searchPlaceholder}
          />
          <SegmentedToggle
            options={STATUS_TABS.map((tab) => ({
              key: tab,
              label: strings.orders[tab],
            }))}
            activeKey={statusTab}
            onChange={(key) => setStatusTab(key as StatusTab)}
            styleOverrides={segmentStyles}
            testIDPrefix="status-tab"
          />
        </View>

        <Animated.View
          key={statusTab}
          style={styles.list}
          entering={FadeIn.duration(motion.transition.crossFade.enter)}
        >
          <ScrollView
            style={styles.list}
            showsVerticalScrollIndicator={false}
            testID={
              statusTab === 'delivered'
                ? 'orders-delivered-list'
                : statusTab === 'cancelled'
                  ? 'orders-cancelled-list'
                  : 'orders-history-list'
            }
          >
            {statusTab === 'delivered' ? (
              <OrdersTabList
                orders={visibleDoneOrders}
                loaded={ordersLoaded && !showLoadingPreview}
                emptyMessage={
                  searchEmptyMessage ?? strings.orders.deliveredEmpty
                }
                testIDPrefix="orders-delivered"
                animateRows
                onReorder={session.role === 'chef' ? undefined : handleReorder}
                chefDeliveredView={session.role === 'chef'}
              />
            ) : statusTab === 'cancelled' ? (
              <OrdersTabList
                orders={visibleCancelledOrders}
                loaded={ordersLoaded && !showLoadingPreview}
                emptyMessage={
                  searchEmptyMessage ?? strings.orders.cancelledEmpty
                }
                testIDPrefix="orders-cancelled"
                onReorder={session.role === 'chef' ? undefined : handleReorder}
                reorderTone="plain"
                cancelledRefundView
                chefCancelledView={session.role === 'chef'}
              />
            ) : (
              <>
                {canteenStatus === 'paused' ? (
                  <OrdersBanner
                    tone="warning"
                    message={strings.checkout.pausedBody}
                    messageTestID="orders-paused-message"
                  />
                ) : null}

                {customerCancel.notice ? (
                  <OrdersBanner
                    tone="error"
                    message={customerCancel.notice}
                    messageTestID="orders-cancel-notice"
                  />
                ) : null}

                <OrdersTabList
                  orders={visibleOngoingOrders}
                  loaded={ordersLoaded && !showLoadingPreview}
                  emptyMessage={
                    searchEmptyMessage ?? strings.orders.activeEmpty
                  }
                  testIDPrefix="orders-active"
                  onCancelOrder={customerCancel.requestCancel}
                  canCancelOrder={customerCancel.canCancel}
                  cancellingOrderId={cancellingOrderId}
                  showUnacceptedOrderNotice={
                    session.role !== 'chef' &&
                    ordersLoaded &&
                    !showLoadingPreview &&
                    visibleOngoingOrders.some(
                      (order) => order.status === 'Confirmed',
                    )
                  }
                />
              </>
            )}
          </ScrollView>
        </Animated.View>
      </View>

      <OrderCancellationDialog
        visible={customerCancel.pendingCancelOrder !== null}
        order={customerCancel.pendingCancelOrder}
        actor="user"
        loading={cancellingOrderId !== null}
        onCancel={customerCancel.dismissCancel}
        onConfirm={() => {
          void customerCancel.confirmCancel();
        }}
      />

      <PaymentResultPopup
        popup={paymentSuccessPopup}
        amount={paymentSuccessPopup?.amount}
        onClose={closePaymentSuccessPopup}
        onKeepBrowsing={keepBrowsingAfterPayment}
      />
    </View>
  );
}
