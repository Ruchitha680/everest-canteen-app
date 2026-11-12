import { useMemo } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import strings from '../../../../constants/strings.json';
import type { OrderSummary } from '../../types';
import { EmptyOrdersCard } from '../EmptyOrdersCard/EmptyOrdersCard';
import { OrderCard, type OrderCardFooterButton } from '../OrderCard/OrderCard';
import { createStyles } from './OrdersTabList.styles';
import { LoadingSkeletonList } from '../../../../components/LoadingIndicator/LoadingSkeletonList';
import { OrderInfoNotice } from '../OrderInfoNotice/OrderInfoNotice';

interface OrdersTabListProps {
  orders: OrderSummary[];
  loaded: boolean;
  emptyMessage: string;
  testIDPrefix: string;
  animateRows?: boolean;
  onCancelOrder?: (order: OrderSummary) => void;
  canCancelOrder?: (order: OrderSummary) => boolean;
  cancellingOrderId?: string | null;
  onReorder?: (order: OrderSummary) => void;
  reorderTone?: 'accent' | 'plain';
  cancelledRefundView?: boolean;
  chefDeliveredView?: boolean;
  chefCancelledView?: boolean;
  showUnacceptedOrderNotice?: boolean;
}

export function OrdersTabList({
  orders,
  loaded,
  emptyMessage,
  testIDPrefix,
  animateRows = false,
  onCancelOrder,
  canCancelOrder,
  cancellingOrderId,
  onReorder,
  reorderTone = 'accent',
  cancelledRefundView = false,
  chefDeliveredView = false,
  chefCancelledView = false,
  showUnacceptedOrderNotice = false,
}: OrdersTabListProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  function footerButtonFor(
    order: OrderSummary,
  ): OrderCardFooterButton | undefined {
    if (onCancelOrder) {
      return {
        label: strings.orders.cancelOrderAction,
        busyLabel: strings.kitchen.cancelling,
        accessibilityLabel: `${strings.orders.cancelOrderAction} ${order.orderId}`,
        testID: `cancel-order-${order.orderId}`,
        tone: 'cancel',
        onPress: () => onCancelOrder(order),
        disabled: !(canCancelOrder ? canCancelOrder(order) : true),
        busy: order.orderId === cancellingOrderId,
      };
    }
    if (onReorder) {
      return {
        label: strings.orders.reorderAction,
        accessibilityLabel: `${strings.orders.reorderAction} ${order.orderId}`,
        testID: `reorder-order-${order.orderId}`,
        tone: reorderTone,
        onPress: () => onReorder(order),
      };
    }
    return undefined;
  }

  return (
    <>
      {!loaded ? (
        <LoadingSkeletonList
          label={strings.orders.loadingOrders}
          variant="order"
          testID={`${testIDPrefix}-loading`}
        />
      ) : orders.length === 0 ? (
        <View style={styles.emptyScreen}>
          <EmptyOrdersCard
            message={emptyMessage}
            testID={`${testIDPrefix}-empty`}
          />
        </View>
      ) : (
        <View style={styles.activeOrders}>
          {showUnacceptedOrderNotice ? (
            <View style={styles.unacceptedNotice}>
              <OrderInfoNotice
                message={strings.orders.unacceptedOrderDisclaimer}
                compactSpacing
                testID="unaccepted-order-disclaimer"
              />
            </View>
          ) : null}
          {orders.map((order) =>
            animateRows ? (
              <Animated.View
                key={order.orderId}
                entering={FadeIn.duration(motion.transition.crossFade.enter)}
                exiting={FadeOut.duration(motion.transition.crossFade.exit)}
              >
                <OrderCard
                  order={order}
                  showContact={false}
                  footerButton={
                    chefDeliveredView ? undefined : footerButtonFor(order)
                  }
                  cancelledRefundView={cancelledRefundView}
                  chefDeliveredView={chefDeliveredView}
                  chefCancelledView={chefCancelledView}
                />
              </Animated.View>
            ) : (
              <OrderCard
                key={order.orderId}
                order={order}
                showContact={false}
                footerButton={
                  chefDeliveredView ? undefined : footerButtonFor(order)
                }
                cancelledRefundView={cancelledRefundView}
                chefDeliveredView={chefDeliveredView}
                chefCancelledView={chefCancelledView}
              />
            ),
          )}
        </View>
      )}
    </>
  );
}
