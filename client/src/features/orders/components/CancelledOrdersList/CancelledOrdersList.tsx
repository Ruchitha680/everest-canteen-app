import { ActivityIndicator, Text, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { EmptyOrdersCard } from '../EmptyOrdersCard/EmptyOrdersCard';
import { OrderCard } from '../OrderCard/OrderCard';
import { createStyles } from './CancelledOrdersList.styles';

interface CancelledOrdersListProps {
  orders: OrderSummary[];
  loaded: boolean;
}

export function CancelledOrdersList({
  orders,
  loaded,
}: CancelledOrdersListProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <>
      <Text style={styles.heading} testID="orders-cancelled-heading">
        {strings.orders.cancelled}
      </Text>

      {!loaded ? (
        <View style={styles.emptyScreen}>
          <ActivityIndicator
            size="large"
            color={theme.colors.orangeDeep}
            style={styles.loading}
            testID="orders-cancelled-loading"
          />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.emptyScreen}>
          <EmptyOrdersCard
            message={strings.orders.cancelledEmpty}
            testID="orders-cancelled-empty"
          />
        </View>
      ) : (
        <View style={styles.activeOrders}>
          {orders.map((order) => (
            <OrderCard key={order.orderId} order={order} showContact={false} />
          ))}
        </View>
      )}
    </>
  );
}
