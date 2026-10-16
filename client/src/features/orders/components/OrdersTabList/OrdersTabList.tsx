import { useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { EmptyOrdersCard } from '../EmptyOrdersCard/EmptyOrdersCard';
import { OrderCard } from '../OrderCard/OrderCard';
import { createStyles } from './OrdersTabList.styles';

interface OrdersTabListProps {
  orders: OrderSummary[];
  loaded: boolean;
  emptyMessage: string;
  testIDPrefix: string;
  animateRows?: boolean;
  onCancelOrder?: (order: OrderSummary) => void;
  cancellingOrderId?: string | null;
}

export function OrdersTabList({
  orders,
  loaded,
  emptyMessage,
  testIDPrefix,
  animateRows = false,
  onCancelOrder,
  cancellingOrderId,
}: OrdersTabListProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <>
      {!loaded ? (
        <View style={styles.emptyScreen}>
          <ActivityIndicator
            size="large"
            color={theme.colors.orangeDeep}
            style={styles.loading}
            testID={`${testIDPrefix}-loading`}
          />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.emptyScreen}>
          <EmptyOrdersCard
            message={emptyMessage}
            testID={`${testIDPrefix}-empty`}
          />
        </View>
      ) : (
        <View style={styles.activeOrders}>
          {orders.map((order) =>
            animateRows ? (
              <Animated.View
                key={order.orderId}
                entering={FadeIn.duration(motion.transition.crossFade.enter)}
                exiting={FadeOut.duration(motion.transition.crossFade.exit)}
              >
                <OrderCard order={order} showContact={false} />
              </Animated.View>
            ) : (
              <OrderCard
                key={order.orderId}
                order={order}
                showContact={false}
                showStatusActions={onCancelOrder !== undefined}
                onCancel={
                  onCancelOrder ? () => onCancelOrder(order) : undefined
                }
                cancelling={order.orderId === cancellingOrderId}
              />
            ),
          )}
        </View>
      )}
    </>
  );
}
