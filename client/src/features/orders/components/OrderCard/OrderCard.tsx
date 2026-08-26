import { useEffect, useState } from 'react';
import { Pressable, View, Text } from 'react-native';

import type { OrderSummary } from '../../types';
import { useMenuData } from '../../../menu/context/MenuDataContext';
import { resolveUserName } from '../../../tickets/services/userNameResolver';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './OrderCard.styles';
import { formatOrderTimestamp } from './formatOrderTimestamp';

/** Per-instance test hooks so each surface can keep its own selectors. */
export interface OrderCardTestIds {
  root?: string;
  amount?: string;
  status?: string;
  markDone?: string;
}

interface OrderCardProps {
  order: OrderSummary;
  /**
   * Chef-only completion control (FR-005): customer surfaces never pass
   * it, so the button simply does not exist there.
   */
  onMarkDone?: () => void;
  testIDs?: OrderCardTestIds;
}

export function OrderCard({ order, onMarkDone, testIDs }: OrderCardProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const { items: menuItems } = useMenuData();
  const isDone = order.status === 'Done';

  const [resolvedName, setResolvedName] = useState<string | undefined>(
    order.userName,
  );

  useEffect(() => {
    if (!order.userName && order.uid) {
      void resolveUserName(order.uid).then((name) => {
        if (name && name !== 'Unknown member') {
          setResolvedName(name);
        }
      });
    }
  }, [order.userName, order.uid]);

  const displayName = order.userName ?? resolvedName;

  function isItemUnavailable(itemId: string): boolean {
    const menuItem = menuItems.find((m) => m.id === itemId);
    return menuItem ? !menuItem.isAvailable : false;
  }

  return (
    <View
      style={styles.card}
      testID={testIDs?.root ?? `order-card-${order.orderId}`}
    >
      <View style={styles.headerRow}>
        <View style={styles.orderIdBlock}>
          <Text style={styles.orderId}>{order.orderId}</Text>
          <Text style={styles.timestamp}>
            {formatOrderTimestamp(order.createdAt)}
          </Text>
        </View>
        <View
          style={[styles.badgeRow, isDone && styles.badgeRowDone]}
          testID={testIDs?.status ?? 'order-status-badge'}
        >
          <View style={[styles.badgeDot, isDone && styles.badgeDotDone]} />
          <Text style={[styles.badge, isDone && styles.badgeDone]}>
            {strings.orders[isDone ? 'done' : 'confirmed']}
          </Text>
        </View>
      </View>
      <View style={styles.headerDivider} />
      {displayName ? (
        <View style={styles.userRow}>
          <Text style={styles.userName}>{displayName}</Text>
          {order.userPhone ? (
            <Text style={styles.userPhone}>{order.userPhone}</Text>
          ) : null}
        </View>
      ) : null}
      <View style={styles.lines}>
        {order.items.map((line) => {
          const unavailable = isItemUnavailable(line.itemId);
          return (
            <View key={line.itemId} style={styles.lineRow}>
              <View style={styles.lineLabelRow}>
                <Text
                  style={[
                    styles.lineLabel,
                    unavailable && styles.lineLabelUnavailable,
                  ]}
                >{`${line.quantity}× ${line.name}`}</Text>
                {unavailable ? (
                  <View style={styles.unavailableBadge}>
                    <Text style={styles.unavailableBadgeText}>
                      {strings.realtimeSync.unavailableBadge}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                style={styles.lineAmount}
              >{`₹${(line.lineAmountPaise / 100).toFixed(2)}`}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.totalBand}>
        <Text style={styles.totalLabel}>{strings.orders.totalLabel}</Text>
        <Text
          style={styles.totalValue}
          testID={testIDs?.amount ?? 'order-total'}
        >{`₹${(order.amountPaise / 100).toFixed(2)}`}</Text>
      </View>
      {onMarkDone ? (
        <Pressable
          onPress={onMarkDone}
          style={({ pressed }) => [
            styles.markDoneButton,
            pressed && styles.markDonePressed,
          ]}
          testID={testIDs?.markDone ?? `mark-done-${order.orderId}`}
          accessibilityLabel={`${strings.kitchen.markAsDone} ${order.orderId}`}
        >
          <Text style={styles.markDoneLabel}>{strings.kitchen.markAsDone}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
