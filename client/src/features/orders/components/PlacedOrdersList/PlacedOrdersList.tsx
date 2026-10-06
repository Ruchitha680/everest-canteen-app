import { useMemo } from 'react';
import { Text, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { CenteredState } from '../../../menu/components/CenteredState/CenteredState';
import type { OrderSummary } from '../../types';
import { useTheme } from '../../../../theme/ThemeProvider';
import { OrderCard } from '../OrderCard/OrderCard';
import { createStyles } from './PlacedOrdersList.styles';

interface PlacedOrdersListProps {
  orders: OrderSummary[];
  onCancelOrder?: (order: OrderSummary) => void;
  cancellingOrderId?: string | null;
  idToken?: string | null;
}

export function PlacedOrdersList({
  orders,
  onCancelOrder,
  cancellingOrderId,
  idToken,
}: PlacedOrdersListProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <>
      <Text style={[styles.heading, styles.sectionHeading]}>
        {strings.orders.placedOrders}
      </Text>

      {orders.length === 0 ? (
        <CenteredState
          emoji="🧾"
          message={strings.orders.activeEmpty}
          testID="orders-active-empty"
        />
      ) : (
        <View style={styles.activeOrders}>
          {orders.map((order) => (
            <OrderCard
              key={order.orderId}
              order={order}
              showContact={false}
              showStatusActions={onCancelOrder !== undefined}
              onCancel={onCancelOrder ? () => onCancelOrder(order) : undefined}
              cancelling={order.orderId === cancellingOrderId}
              idToken={idToken}
            />
          ))}
        </View>
      )}
    </>
  );
}
