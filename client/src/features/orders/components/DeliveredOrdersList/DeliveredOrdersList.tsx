import { ActivityIndicator, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import type { OrderSummary } from '../../types';
import { OrderCard } from '../OrderCard/OrderCard';
import { createStyles } from './DeliveredOrdersList.styles';

interface DeliveredOrdersListProps {
  orders: OrderSummary[];
  loaded: boolean;
}

export function DeliveredOrdersList({
  orders,
  loaded,
}: DeliveredOrdersListProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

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
            testID="orders-delivered-loading"
          />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.emptyScreen}>
          <CenteredState
            emoji="📦"
            message={strings.orders.deliveredEmpty}
            testID="orders-delivered-empty"
          />
        </View>
      ) : (
        <View style={styles.activeOrders}>
          {orders.map((order) => (
            <Animated.View
              key={order.orderId}
              layout={LinearTransition.duration(motion.duration.medium1)}
            >
              <Animated.View
                entering={FadeIn.duration(motion.transition.crossFade.enter)}
                exiting={FadeOut.duration(motion.transition.crossFade.exit)}
              >
                <OrderCard order={order} showContact={false} />
              </Animated.View>
            </Animated.View>
          ))}
        </View>
      )}
    </>
  );
}
