import { AppText as Text } from '../../../../components/AppText/AppText';
import { memo, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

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
}

export interface OrderCardFooterButton {
  label: string;
  busyLabel?: string;
  accessibilityLabel: string;
  testID: string;
  tone: 'cancel' | 'accent' | 'plain';
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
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
  footerButton?: OrderCardFooterButton;
  testIDs?: OrderCardTestIds;
  idToken?: string | null;
  cancelledRefundView?: boolean;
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
  footerButton,
  testIDs,
  idToken,
  cancelledRefundView = false,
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

  const showHeaderCancel =
    actions.showCancel && Boolean(onCancel) && !footerButton;
  const showHeaderAccept = actions.showAccept && Boolean(onAccept);
  const showHeaderMarkDone = actions.showMarkDone && Boolean(onMarkDone);

  const hasActions = showHeaderCancel || showHeaderAccept || showHeaderMarkDone;
  const showBadge = !showStatusActions || !hasActions;

  const HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

  const cookingRequestText = (order.cookingRequest ?? '').trim();
  const hasCookingRequest = cookingRequestText.length > 0;
  const showRefundStatusCard =
    cancelledRefundView &&
    order.status === 'Cancelled' &&
    (order.refundStatus === 'pending' || order.refundStatus === 'processed');
  const isRefundProcessed = order.refundStatus === 'processed';

  const actionButtons = showBadge ? null : (
    <View style={styles.headerActions}>
      {showHeaderCancel && onCancel ? (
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
      {showHeaderAccept && onAccept ? (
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
      {showHeaderMarkDone && onMarkDone ? (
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
          {!showRefundStatusCard ? (
            <Text style={styles.orderId} numberOfLines={1}>
              {order.orderId}
            </Text>
          ) : null}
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
        </View>
      </View>
      {!showRefundStatusCard ? <View style={styles.headerDivider} /> : null}
      {showContact ? (
        <View style={styles.userRow}>
          <View style={styles.userIdentity}>
            <Text style={styles.userName}>{displayName}</Text>
            <Text style={styles.userPhone}>{displayPhone}</Text>
          </View>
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
      {showRefundStatusCard ? (
        <View
          style={styles.refundPanel}
          testID={`refund-processed-${order.orderId}`}
        >
          <View style={styles.refundPanelHeader}>
            <View style={styles.refundIcon}>
              <Text style={styles.refundCheck}>✓</Text>
            </View>
            <View style={styles.refundHeadingBlock}>
              <Text style={styles.refundTitle}>
                {isRefundProcessed
                  ? strings.orders.refundProcessedTitle
                  : strings.orders.refundInitiatedTitle}
              </Text>
              <Text style={styles.refundSubtitle}>
                {order.cancelledBy === 'chef'
                  ? strings.orders.cancelledByCanteen
                  : strings.orders.cancelledByYou}
              </Text>
            </View>
            <Text style={styles.refundAmount}>
              {`₹${((order.refundAmountPaise ?? order.amountPaise) / 100).toFixed(2)}`}
            </Text>
          </View>
          <Text style={styles.refundDescription}>
            {isRefundProcessed
              ? strings.orders.refundProcessedBody
              : strings.orders.refundInitiatedBody}
          </Text>
          {order.refundBankReferenceNumber ? (
            <View
              style={styles.refundReference}
              testID={`refund-bank-reference-${order.orderId}`}
            >
              <Text style={styles.refundReferenceLabel}>
                {strings.orders.refundReferenceLabel}
              </Text>
              <Text style={styles.refundReferenceValue}>
                {order.refundBankReferenceNumber}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {showRefundStatusCard ? (
        <Text style={styles.refundFootnote}>
          {order.refundBankReferenceNumber
            ? strings.orders.refundProcessedFootnote
            : strings.orders.refundReferenceMissingFootnote}
        </Text>
      ) : null}
      {hasCookingRequest ? (
        <View
          testID={testIDs?.cookingRequest ?? 'cooking-request'}
          style={styles.cookingRequest}
        >
          <Text style={styles.cookingRequestText}>{order.cookingRequest}</Text>
        </View>
      ) : null}
      {footerButton ? (
        <Pressable
          onPress={footerButton.onPress}
          disabled={footerButton.disabled || footerButton.busy}
          accessibilityRole="button"
          accessibilityState={{
            disabled:
              Boolean(footerButton.disabled) || Boolean(footerButton.busy),
            busy: Boolean(footerButton.busy),
          }}
          accessibilityLabel={footerButton.accessibilityLabel}
          testID={footerButton.testID}
          style={({ pressed }) => [
            styles.footerBand,
            footerButton.tone === 'cancel'
              ? styles.footerCancel
              : footerButton.tone === 'plain'
                ? styles.footerPlain
                : styles.footerAccent,
            (footerButton.disabled || footerButton.busy) &&
              styles.footerDisabled,
            pressed && !footerButton.disabled && !footerButton.busy
              ? styles.footerPressed
              : null,
          ]}
        >
          {footerButton.busy ? (
            <ActivityIndicator
              size="small"
              color={
                footerButton.tone === 'accent'
                  ? theme.colors.textOnAccent
                  : theme.colors.cancelInk
              }
            />
          ) : null}
          <Text
            numberOfLines={1}
            style={[
              styles.footerLabel,
              footerButton.tone === 'cancel'
                ? styles.footerCancelLabel
                : footerButton.tone === 'plain'
                  ? styles.footerPlainLabel
                  : styles.footerAccentLabel,
            ]}
          >
            {footerButton.busy
              ? (footerButton.busyLabel ?? footerButton.label)
              : footerButton.label}
          </Text>
        </Pressable>
      ) : (
        <View style={styles.totalBand}>
          <Text style={styles.totalLabel}>{strings.orders.totalLabel}</Text>
          <Text
            style={styles.totalValue}
            testID={testIDs?.amount ?? 'order-total'}
          >{`₹${(order.amountPaise / 100).toFixed(2)}`}</Text>
        </View>
      )}
    </View>
  );
});
