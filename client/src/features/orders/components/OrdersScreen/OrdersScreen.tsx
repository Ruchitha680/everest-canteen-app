import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';

import { ScrollView, useWindowDimensions, View } from 'react-native';

import Animated, { FadeIn } from 'react-native-reanimated';

import { Redirect } from 'expo-router';

import { isRole } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { useAndroidBackToMenu } from '../../../menu/hooks/useAndroidBackToMenu';
import { SegmentedToggle } from '../../../../components/SegmentedToggle/SegmentedToggle';
import { ConfirmDialog } from '../../../menu/components/ConfirmDialog/ConfirmDialog';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { motion } from '../../../../theme/motion';

import type { StatusTab } from '../../types';

import { doneOrderWithinRetention } from '../../services/orderHistory';
import { compareNewestFirst } from '../../services/compareNewestFirst';
import { interpolateOrderAmount } from '../../services/formatOrderAmount';

import { OrdersTabList } from '../OrdersTabList/OrdersTabList';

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

  const { cancelEnabled, cancellingOrderId } = customerCancel;

  const { ongoingOrders } = useOngoingOrders(orders);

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
              badge:
                tab === 'ongoing'
                  ? ongoingOrders.length
                  : tab === 'delivered'
                    ? doneOrders.length
                    : cancelledOrders.length,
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
              />
            ) : statusTab === 'cancelled' ? (
              <OrdersTabList
                orders={cancelledOrders}
                loaded={ordersLoaded}
                emptyMessage={strings.orders.cancelledEmpty}
                testIDPrefix="orders-cancelled"
              />
            ) : (
              <>
                {canteenStatus === 'paused' ? (
                  <Text
                    style={styles.pausedMessage}
                    testID="orders-paused-message"
                  >
                    {strings.orders.servicePausedMessage}
                  </Text>
                ) : null}

                {customerCancel.notice ? (
                  <Text
                    style={styles.cancelNotice}
                    testID="orders-cancel-notice"
                  >
                    {customerCancel.notice}
                  </Text>
                ) : null}

                <OrdersTabList
                  orders={ongoingOrders}
                  loaded={ordersLoaded}
                  emptyMessage={strings.orders.activeEmpty}
                  testIDPrefix="orders-active"
                  onCancelOrder={
                    cancelEnabled ? customerCancel.requestCancel : undefined
                  }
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
    </View>
  );
}
