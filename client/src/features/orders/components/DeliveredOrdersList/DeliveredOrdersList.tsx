import { useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { EmptyOrdersCard } from '../EmptyOrdersCard/EmptyOrdersCard';
import { OrderCard } from '../OrderCard/OrderCard';
import { createStyles } from './DeliveredOrdersList.styles';

interface DeliveredOrdersListProps {
  orders: OrderSummary[];
  loaded: boolean;
  idToken?: string | null;
}

export function DeliveredOrdersList({
  orders,
  loaded,
  idToken,
}: DeliveredOrdersListProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <>
      <Text style={styles.heading} testID="orders-delivered-heading">
        {strings.orders.delivered}
      </Text>

      {!loaded ? (
        <View style={styles.emptyScreen}>
          <ActivityIndicator
            size="large"
            color={theme.colors.orangeDeep}
            style={styles.loading}
            testID="orders-delivered-loading"
          />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.emptyScreen}>
          <EmptyOrdersCard
            message={strings.orders.deliveredEmpty}
            testID="orders-delivered-empty"
          />
        </View>
      ) : (
        <View style={styles.activeOrders}>
          {orders.map((order) => (
            <Animated.View key={order.orderId}>
              <Animated.View
                entering={FadeIn.duration(motion.transition.crossFade.enter)}
                exiting={FadeOut.duration(motion.transition.crossFade.exit)}
              >
                <OrderCard
                  order={order}
                  showContact={false}
                  idToken={idToken}
                />
              </Animated.View>
            </Animated.View>
          ))}
        </View>
      )}
    </>
  );
}
