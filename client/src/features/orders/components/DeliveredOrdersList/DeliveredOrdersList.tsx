import { useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import type { OrderSummary } from '../../types';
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
            <OrderCard
              key={order.orderId}
              order={order}
              showContact={false}
              idToken={idToken}
            />
          ))}
        </View>
      )}
    </>
  );
}
