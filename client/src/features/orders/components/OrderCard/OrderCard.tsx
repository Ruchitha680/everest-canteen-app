import { memo, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View, Text } from 'react-native';

import type { OrderSummary } from '../../types';
import { useSession } from '../../../auth/context/SessionContext';
import {
  resolveUserContact,
  type UserContact,
} from '../../../tickets/services/userNameResolver';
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
   * Known contact to prefer (e.g. the signed-in user's own profile on the
   * customer side). Falls back to resolving from the order's uid server-side.
   */
  contact?: UserContact;
  /**
   * Hides the customer name/phone rows (user side). The chef side always
   * renders them for order handoff, so it keeps the default `true`.
   */
  showContact?: boolean;
  /**
   * Chef-only completion control (FR-005): customer surfaces never pass
   * it, so the button simply does not exist there.
   */
  onMarkDone?: () => void;
  /** True while the mark-as-done API call is in flight. */
  markingDone?: boolean;
  testIDs?: OrderCardTestIds;
}

export const OrderCard = memo(function OrderCard({
  order,
  contact,
  showContact = true,
  onMarkDone,
  markingDone = false,
  testIDs,
}: OrderCardProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const isDone = order.status === 'Done';
  const { getIdToken } = useSession();

  const [resolved, setResolved] = useState<UserContact>({});
  const [, setResolutionDone] = useState(false);

  useEffect(() => {
    if (!showContact) {
      setResolutionDone(true);
      return;
    }
    const hasPhone = order.userPhone || contact?.phone;
    if (!order.uid || hasPhone) {
      setResolutionDone(true);
      return;
    }
    let cancelled = false;
    void getIdToken().then((token) =>
      resolveUserContact(order.uid, token ?? undefined).then((entry) => {
        if (!cancelled) {
          setResolved(entry);
          setResolutionDone(true);
        }
      }),
    );
    return () => {
      cancelled = true;
    };
  }, [order.uid, order.userPhone, contact?.phone, showContact, getIdToken]);

  const resolvedName = contact?.name ?? order.userName ?? resolved.name;
  const resolvedPhone = contact?.phone ?? order.userPhone ?? resolved.phone;
  const displayName = resolvedName || strings.orders.unknownCustomer;
  const displayPhone = resolvedPhone || strings.orders.noPhoneOnFile;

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
      {showContact ? (
        <View style={styles.userRow}>
          <Text style={styles.userName}>{displayName}</Text>
          <Text style={styles.userPhone}>{displayPhone}</Text>
        </View>
      ) : null}
      <View style={styles.lines}>
        {order.items.map((line) => (
          <View key={line.itemId} style={styles.lineRow}>
            <Text style={styles.lineLabel}>
              {`${line.quantity}× ${line.name}`}
            </Text>
            <Text
              style={styles.lineAmount}
            >{`₹${(line.lineAmountPaise / 100).toFixed(2)}`}</Text>
          </View>
        ))}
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
          disabled={markingDone}
          accessibilityRole="button"
          accessibilityState={{ busy: markingDone }}
          accessibilityLabel={`${strings.kitchen.markAsDone} ${order.orderId}`}
          style={({ pressed }) => [
            styles.markDoneButton,
            (pressed || markingDone) && styles.markDonePressed,
          ]}
          testID={testIDs?.markDone ?? `mark-done-${order.orderId}`}
        >
          {markingDone ? (
            <>
              <ActivityIndicator
                size="small"
                color={theme.colors.textOnAccent}
              />
              <Text style={styles.markDoneLabel}>
                {strings.kitchen.marking}
              </Text>
            </>
          ) : (
            <Text style={styles.markDoneLabel}>
              {strings.kitchen.markAsDone}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
});
