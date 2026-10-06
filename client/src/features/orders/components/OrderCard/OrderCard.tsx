import { memo, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View, Text } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import type { OrderSummary } from '../../types';
import { useSession } from '../../../auth/context/SessionContext';
import { useFeatureFlags } from '../../../../services/featureFlags/FeatureFlagsContext';
import {
  resolveUserContact,
  type UserContact,
} from '../../../tickets/services/userNameResolver';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './OrderCard.styles';
import { formatOrderTimestamp } from './formatOrderTimestamp';
import { resolveOrderActions, resolveOrderStatusView } from './orderStatusView';

export interface OrderCardTestIds {
  root?: string;
  amount?: string;
  status?: string;
  markDone?: string;
  accept?: string;
  cancel?: string;
  cookingRequest?: string;
  cookingRequestToggle?: string;
}

interface OrderCardProps {
  order: OrderSummary;
  contact?: UserContact;
  showContact?: boolean;
  onMarkDone?: () => void;
  markingDone?: boolean;
  showStatusActions?: boolean;
  onAccept?: () => void;
  onCancel?: () => void;
  accepting?: boolean;
  cancelling?: boolean;
  testIDs?: OrderCardTestIds;
  idToken?: string | null;
}

export const OrderCard = memo(function OrderCard({
  order,
  contact,
  showContact = true,
  onMarkDone,
  markingDone = false,
  showStatusActions = false,
  onAccept,
  onCancel,
  accepting = false,
  cancelling = false,
  testIDs,
  idToken,
}: OrderCardProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { flags } = useFeatureFlags();
  const statusView = resolveOrderStatusView(order.status);
  const actions = resolveOrderActions({
    status: order.status,
    refundFeatureEnabled: showStatusActions && flags.refundFeature,
    hasMarkDoneHandler: Boolean(onMarkDone),
  });
  const { getIdToken } = useSession();

  const [resolved, setResolved] = useState<UserContact>({});
  const [requestVisible, setRequestVisible] = useState(false);

  useEffect(() => {
    if (!showContact) {
      return;
    }
    const hasPhone = order.userPhone || contact?.phone;
    if (!order.uid || hasPhone) {
      return;
    }
    let cancelled = false;
    const tokenPromise =
      idToken !== undefined ? Promise.resolve(idToken) : getIdToken();
    void tokenPromise.then((token) =>
      resolveUserContact(order.uid, token ?? undefined).then((entry) => {
        if (!cancelled) {
          setResolved(entry);
        }
      }),
    );
    return () => {
      cancelled = true;
    };
  }, [
    order.uid,
    order.userPhone,
    contact?.phone,
    showContact,
    getIdToken,
    idToken,
  ]);

  const resolvedName = contact?.name ?? order.userName ?? resolved.name;
  const resolvedPhone = contact?.phone ?? order.userPhone ?? resolved.phone;
  const displayName = resolvedName || strings.orders.unknownCustomer;
  const displayPhone = resolvedPhone || strings.orders.noPhoneOnFile;

  const toneStyles = useMemo(
    () =>
      ({
        placed: {},
        preparing: {
          row: styles.badgeRowAccepted,
          dot: styles.badgeDotAccepted,
          text: styles.badgeAccepted,
        },
        delivered: {
          row: styles.badgeRowDone,
          dot: styles.badgeDotDone,
          text: styles.badgeDone,
        },
        cancelled: {
          row: styles.badgeRowCancelled,
          dot: styles.badgeDotCancelled,
          text: styles.badgeCancelled,
        },
      })[statusView.tone],
    [statusView.tone, styles],
  );
  const actionBusy = accepting || cancelling;

  const hasActions =
    actions.showAccept || actions.showCancel || actions.showMarkDone;
  const showBadge = !showStatusActions || !hasActions;

  const HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

  const cookingRequestText = (order.cookingRequest ?? '').trim();
  const hasCookingRequest = cookingRequestText.length > 0;

  const cookingRequestButton = hasCookingRequest ? (
    <Pressable
      onPress={() => setRequestVisible((visible) => !visible)}
      hitSlop={HIT_SLOP}
      accessibilityRole="button"
      accessibilityState={{ expanded: requestVisible }}
      accessibilityLabel={`${strings.orders.cookingRequestLabel} ${
        requestVisible
          ? strings.orders.hideCookingRequest
          : strings.orders.showCookingRequest
      }`}
      style={({ pressed }) => [
        styles.requestButton,
        requestVisible && styles.requestButtonOpen,
        pressed && styles.requestButtonPressed,
      ]}
      testID={
        testIDs?.cookingRequestToggle ??
        `cooking-request-toggle-${order.orderId}`
      }
    >
      <MaterialIcons
        name={requestVisible ? 'visibility-off' : 'visibility'}
        size={13}
        color={requestVisible ? theme.colors.textOnAccent : theme.colors.accent}
      />
      <Text
        style={[
          styles.requestButtonLabel,
          requestVisible && styles.requestButtonLabelOpen,
        ]}
      >
        {strings.orders.cookingRequestLabel}
      </Text>
    </Pressable>
  ) : null;

  const actionButtons = showBadge ? null : (
    <View style={styles.headerActions}>
      {actions.showCancel && onCancel ? (
        <Pressable
          onPress={onCancel}
          disabled={actionBusy}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityState={{ busy: cancelling, disabled: actionBusy }}
          accessibilityLabel={`${strings.kitchen.cancel} ${order.orderId}`}
          style={({ pressed }) => [
            styles.headerAction,
            styles.headerActionOutline,
            pressed && styles.headerActionOutlinePressed,
          ]}
          testID={testIDs?.cancel ?? `cancel-order-${order.orderId}`}
        >
          {cancelling ? (
            <>
              <ActivityIndicator size="small" color={theme.colors.delete} />
              <Text style={styles.headerActionOutlineLabel}>
                {strings.kitchen.cancelling}
              </Text>
            </>
          ) : (
            <Text style={styles.headerActionOutlineLabel}>
              {strings.kitchen.cancel}
            </Text>
          )}
        </Pressable>
      ) : null}
      {actions.showAccept && onAccept ? (
        <Pressable
          onPress={onAccept}
          disabled={actionBusy}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityState={{ busy: accepting, disabled: actionBusy }}
          accessibilityLabel={`${strings.kitchen.accept} ${order.orderId}`}
          style={({ pressed }) => [
            styles.headerAction,
            styles.headerActionSolid,
            pressed && styles.headerActionSolidPressed,
          ]}
          testID={testIDs?.accept ?? `accept-order-${order.orderId}`}
        >
          {accepting ? (
            <>
              <ActivityIndicator
                size="small"
                color={theme.colors.textOnAccent}
              />
              <Text style={styles.headerActionSolidLabel}>
                {strings.kitchen.accepting}
              </Text>
            </>
          ) : (
            <Text style={styles.headerActionSolidLabel}>
              {strings.kitchen.accept}
            </Text>
          )}
        </Pressable>
      ) : null}
      {actions.showMarkDone && onMarkDone ? (
        <Pressable
          onPress={onMarkDone}
          disabled={markingDone}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityState={{ busy: markingDone }}
          accessibilityLabel={`${strings.kitchen.markAsDone} ${order.orderId}`}
          style={({ pressed }) => [
            styles.headerAction,
            styles.headerActionSolid,
            (pressed || markingDone) && styles.headerActionSolidPressed,
          ]}
          testID={testIDs?.markDone ?? `mark-done-${order.orderId}`}
        >
          {markingDone ? (
            <>
              <ActivityIndicator
                size="small"
                color={theme.colors.textOnAccent}
              />
              <Text style={styles.headerActionSolidLabel}>
                {strings.kitchen.marking}
              </Text>
            </>
          ) : (
            <Text style={styles.headerActionSolidLabel}>
              {strings.kitchen.markAsDone}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <View
      style={styles.card}
      testID={testIDs?.root ?? `order-card-${order.orderId}`}
    >
      <View style={styles.headerRow} testID="order-header">
        <View style={styles.orderIdBlock}>
          <Text style={styles.orderId} numberOfLines={1}>
            {order.orderId}
          </Text>
          <Text style={styles.timestamp} numberOfLines={1}>
            {formatOrderTimestamp(order.createdAt)}
          </Text>
        </View>
        <View style={styles.headerEnd}>
          {showBadge ? (
            <View
              style={[styles.badgeRow, toneStyles.row]}
              testID={testIDs?.status ?? 'order-status-badge'}
            >
              <View style={[styles.badgeDot, toneStyles.dot]} />
              <Text style={[styles.badge, toneStyles.text]}>
                {statusView.label}
              </Text>
            </View>
          ) : (
            actionButtons
          )}
          {showContact ? null : cookingRequestButton}
        </View>
      </View>
      <View style={styles.headerDivider} />
      {showContact ? (
        <View style={styles.userRow}>
          <View style={styles.userIdentity}>
            <Text style={styles.userName}>{displayName}</Text>
            <Text style={styles.userPhone}>{displayPhone}</Text>
          </View>
          {cookingRequestButton}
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
      {hasCookingRequest && requestVisible ? (
        <View
          testID={testIDs?.cookingRequest ?? 'cooking-request'}
          style={styles.cookingRequest}
        >
          <Text style={styles.cookingRequestText}>{order.cookingRequest}</Text>
        </View>
      ) : null}
      <View style={styles.totalBand}>
        <Text style={styles.totalLabel}>{strings.orders.totalLabel}</Text>
        <Text
          style={styles.totalValue}
          testID={testIDs?.amount ?? 'order-total'}
        >{`₹${(order.amountPaise / 100).toFixed(2)}`}</Text>
      </View>
    </View>
  );
});
