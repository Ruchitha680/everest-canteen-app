import { View, Text } from 'react-native';

import type { OrderSummary } from '../../types';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './OrderCard.styles';
import { formatOrderTimestamp } from './formatOrderTimestamp';

export function OrderCard({ order }: { order: OrderSummary }) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.orderIdBlock}>
          <Text style={styles.orderId} testID="order-id">
            {order.orderId}
          </Text>
          <Text style={styles.timestamp}>
            {formatOrderTimestamp(order.createdAt)}
          </Text>
        </View>
        <View style={styles.badgeRow} testID="order-status-badge">
          <View style={styles.badgeDot} />
          <Text style={styles.badge}>{strings.orders.confirmed}</Text>
        </View>
      </View>
      <View style={styles.lines}>
        {order.items.map((line) => (
          <View key={line.itemId} style={styles.lineRow}>
            <Text
              style={styles.lineLabel}
            >{`${line.quantity}× ${line.name}`}</Text>
            <Text style={styles.lineAmount}>
              {`₹${(line.lineAmountPaise / 100).toFixed(2)}`}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>{strings.orders.totalLabel}</Text>
        <Text
          style={styles.totalValue}
          testID="order-total"
        >{`₹${(order.amountPaise / 100).toFixed(2)}`}</Text>
      </View>
    </View>
  );
}
