import { useCallback, useMemo } from 'react';

import { ScrollView, useWindowDimensions, View } from 'react-native';

import Animated, { FadeIn } from 'react-native-reanimated';

import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import {
  useCart,
  type CartQuantities,
} from '../../../cart/context/CartContext';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import { ConfirmDialog } from '../../../menu/components/ConfirmDialog/ConfirmDialog';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { motion } from '../../../../theme/motion';

import type { OrderSummary, StatusTab } from '../../types';

import { doneOrderWithinRetention } from '../../services/orderHistory';
import { compareNewestFirst } from '../../services/compareNewestFirst';
import { interpolateOrderAmount } from '../../services/formatOrderAmount';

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

export function OrdersScreen() {
  const session = useSession();
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    paymentSuccess?: string;
    paymentAmount?: string;
  }>();
  const cart = useCart();
  const { width } = useWindowDimensions();
  const compactTabs = width < TABS_COMPACT_WIDTH;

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

  const customerCancel = useCustomerCancel({ refreshOrders });

  const { cancellingOrderId } = customerCancel;

  const { ongoingOrders } = useOngoingOrders(orders);

  const paymentSuccessPopup =
    params.paymentSuccess === 'true'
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
    router.replace(`/orders?role=${session.role}`);
  }, [router, session.role]);

  const keepBrowsingAfterPayment = useCallback(() => {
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

  if (!isRole(session.role)) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <View style={styles.screen}>
      <View style={styles.body}>
        <View style={styles.headerBar} testID="orders-filter-bar">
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
                orders={doneOrders}
                loaded={ordersLoaded}
                emptyMessage={strings.orders.deliveredEmpty}
                testIDPrefix="orders-delivered"
                animateRows
                onReorder={session.role === 'chef' ? undefined : handleReorder}
                chefDeliveredView={session.role === 'chef'}
              />
            ) : statusTab === 'cancelled' ? (
              <OrdersTabList
                orders={cancelledOrders}
                loaded={ordersLoaded}
                emptyMessage={strings.orders.cancelledEmpty}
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
                  orders={ongoingOrders}
                  loaded={ordersLoaded}
                  emptyMessage={strings.orders.activeEmpty}
                  testIDPrefix="orders-active"
                  onCancelOrder={customerCancel.requestCancel}
                  canCancelOrder={customerCancel.canCancel}
                  cancellingOrderId={cancellingOrderId}
                />
              </>
            )}
          </ScrollView>
        </Animated.View>
      </View>

      <ConfirmDialog
        visible={customerCancel.pendingCancelOrder !== null}
        title={strings.orders.cancelDialogTitle}
        body={
          customerCancel.pendingCancelOrder
            ? interpolateOrderAmount(
                strings.orders.cancelDialogBody,
                customerCancel.pendingCancelOrder.amountPaise,
              )
            : ''
        }
        confirmLabel={strings.orders.cancelAndRefundAction}
        cancelLabel={strings.orders.keepOrderAction}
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
