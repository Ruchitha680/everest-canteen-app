import { AppText as Text } from '../../../../components/AppText/AppText';
import { memo, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { LoadingArc } from '../../../../components/LoadingIndicator/LoadingArc';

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
  chefDeliveredView?: boolean;
  chefCancelledView?: boolean;
  chefOngoingView?: boolean;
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
  chefDeliveredView = false,
  chefCancelledView = false,
  chefOngoingView = false,
}: OrderCardProps) {
  const theme = useTheme();
  const { width: viewportWidth } = useWindowDimensions();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isDesktopWeb =
    Platform.OS === 'web' &&
    viewportWidth >= theme.dimensions.desktopBreakpoint;
  const useCompactCancelButton = isDesktopWeb;
  const { flags } = useFeatureFlags();
  const statusView = resolveOrderStatusView(order.status);
  const actions = resolveOrderActions({
    status: order.status,
    refundFeatureEnabled: showStatusActions && flags.refundFeature,
    hasMarkDoneHandler: Boolean(onMarkDone),
  });
  const { getIdToken } = useSession();

  const [resolved, setResolved] = useState<UserContact>({});
  const [reorderHovered, setReorderHovered] = useState(false);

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
  const isReorderButton = footerButton?.label === strings.orders.reorderAction;
  const isFooterDisabled =
    Boolean(footerButton?.disabled) || Boolean(footerButton?.busy);

  const showHeaderCancel =
    actions.showCancel && Boolean(onCancel) && !footerButton;
  const showHeaderAccept = actions.showAccept && Boolean(onAccept);
  const showHeaderMarkDone = actions.showMarkDone && Boolean(onMarkDone);

  const hasActions = showHeaderCancel || showHeaderAccept || showHeaderMarkDone;
  const hidePlacedStatus =
    order.status === 'Confirmed' && footerButton?.tone === 'cancel';
  const showBadge = (!showStatusActions || !hasActions) && !hidePlacedStatus;

  const HIT_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

  const cookingRequestText = (order.cookingRequest ?? '').trim();
  const hasCookingRequest = cookingRequestText.length > 0;
  const showCookingInstructionsLabel =
    chefOngoingView || footerButton?.tone === 'cancel';
  const showRefundStatusCard =
    !chefCancelledView &&
    cancelledRefundView &&
    order.status === 'Cancelled' &&
    (order.refundStatus === 'pending' || order.refundStatus === 'processed');
  const isRefundProcessed = order.refundStatus === 'processed';
  const formatOrderClock = (timestamp: string) => {
    const date = new Date(timestamp);
    const hours = date.getHours() % 12 || 12;
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes} ${date.getHours() >= 12 ? 'PM' : 'AM'}`;
  };
  const formatCancelledTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const month = date.toLocaleString('en', { month: 'short' });
    const day = date.getDate();
    return `${month} ${day} · ${formatOrderClock(timestamp)}`;
  };

  const actionButtons = showBadge ? null : (
    <View
      style={[
        styles.headerActions,
        chefOngoingView && styles.chefOngoingActions,
        chefOngoingView && isDesktopWeb && styles.chefOngoingActionsWeb,
      ]}
    >
      {showHeaderCancel && onCancel ? (
        <Pressable
          onPress={onCancel}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityState={{ busy: cancelling }}
          accessibilityLabel={`${strings.kitchen.cancel} ${order.orderId}`}
          style={({ pressed }) => [
            styles.headerAction,
            chefOngoingView && styles.chefOngoingButton,
            chefOngoingView && !isDesktopWeb && styles.chefOngoingCancelButton,
            styles.headerActionOutline,
            pressed && styles.headerActionOutlinePressed,
          ]}
          testID={testIDs?.cancel ?? `cancel-order-${order.orderId}`}
        >
          {cancelling ? (
            <>
              <LoadingArc
                size={16}
                color={theme.colors.delete}
                testID="order-action-loading"
              />
              <Text
                style={[
                  styles.headerActionOutlineLabel,
                  chefOngoingView && styles.chefOngoingButtonLabel,
                ]}
              >
                {strings.kitchen.cancelling}
              </Text>
            </>
          ) : (
            <Text
              style={[
                styles.headerActionOutlineLabel,
                chefOngoingView && styles.chefOngoingButtonLabel,
              ]}
            >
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
          accessibilityLabel={`${chefOngoingView ? strings.kitchen.acceptOrder : strings.kitchen.accept} ${order.orderId}`}
          style={({ pressed }) => [
            styles.headerAction,
            chefOngoingView && styles.chefOngoingButton,
            chefOngoingView && !isDesktopWeb && styles.chefOngoingAcceptButton,
            styles.headerActionSolid,
            pressed && styles.headerActionSolidPressed,
          ]}
          testID={testIDs?.accept ?? `accept-order-${order.orderId}`}
        >
          {accepting ? (
            <>
              <LoadingArc
                size={16}
                color={theme.colors.textOnAccent}
                testID="order-action-loading"
              />
              <Text
                style={[
                  styles.headerActionSolidLabel,
                  chefOngoingView && styles.chefOngoingButtonLabel,
                ]}
              >
                {strings.kitchen.accepting}
              </Text>
            </>
          ) : (
            <Text
              style={[
                styles.headerActionSolidLabel,
                chefOngoingView && styles.chefOngoingButtonLabel,
              ]}
            >
              {chefOngoingView
                ? strings.kitchen.acceptOrder
                : strings.kitchen.accept}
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
          accessibilityLabel={`${strings.kitchen.markAsDelivered} ${order.orderId}`}
          style={({ pressed }) => [
            styles.headerAction,
            styles.headerActionSolid,
            (pressed || markingDone) && styles.headerActionSolidPressed,
          ]}
          testID={testIDs?.markDone ?? `mark-done-${order.orderId}`}
        >
          {markingDone ? (
            <LoadingArc
              size={16}
              color={theme.colors.textOnAccent}
              testID="order-action-loading"
            />
          ) : (
            <Text style={styles.headerActionSolidLabel}>
              {strings.kitchen.markAsDelivered}
            </Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <View
      style={[
        styles.card,
        chefDeliveredView && styles.chefDeliveredCard,
        chefCancelledView && styles.chefCancelledCard,
        chefOngoingView && styles.chefOngoingCard,
      ]}
      testID={testIDs?.root ?? `order-card-${order.orderId}`}
    >
      <View style={styles.headerRow} testID="order-header">
        <View style={styles.orderIdBlock}>
          {!showRefundStatusCard ? (
            <Text
              style={
                chefDeliveredView || chefCancelledView
                  ? styles.deliveredOrderId
                  : styles.orderId
              }
              numberOfLines={1}
            >
              {order.orderId}
            </Text>
          ) : null}
          {!chefDeliveredView && !chefOngoingView ? (
            <Text style={styles.timestamp} numberOfLines={1}>
              {formatOrderTimestamp(order.createdAt)}
            </Text>
          ) : null}
        </View>
        <View style={styles.headerEnd}>
          {showBadge ? (
            <View
              style={[
                styles.badgeRow,
                toneStyles.row,
                chefDeliveredView && styles.deliveredBadge,
                chefCancelledView && styles.chefCancelledBadge,
              ]}
              testID={testIDs?.status ?? 'order-status-badge'}
            >
              {!chefDeliveredView && !chefCancelledView ? (
                <View style={[styles.badgeDot, toneStyles.dot]} />
              ) : null}
              <Text
                style={[
                  styles.badge,
                  toneStyles.text,
                  (chefDeliveredView || chefCancelledView) &&
                    styles.deliveredBadgeText,
                ]}
              >
                {statusView.label}
              </Text>
            </View>
          ) : chefOngoingView ? null : (
            actionButtons
          )}
        </View>
      </View>
      {chefDeliveredView ||
      chefCancelledView ||
      chefOngoingView ||
      showContact ? (
        <View style={styles.userRow}>
          <View style={styles.userIdentity}>
            <Text
              style={
                chefDeliveredView || chefCancelledView || chefOngoingView
                  ? styles.deliveredName
                  : styles.userName
              }
            >
              {displayName}
            </Text>
            {chefDeliveredView || chefCancelledView || chefOngoingView ? (
              <Text style={styles.timestamp} numberOfLines={1}>
                {chefCancelledView
                  ? formatCancelledTimestamp(
                      order.cancelledAt ?? order.createdAt,
                    )
                  : formatOrderTimestamp(order.createdAt)}
              </Text>
            ) : null}
            {!chefDeliveredView && !chefCancelledView && !chefOngoingView ? (
              <Text style={styles.userPhone}>{displayPhone}</Text>
            ) : null}
          </View>
        </View>
      ) : null}
      {!showRefundStatusCard ? (
        <View
          style={[
            styles.headerDivider,
            chefCancelledView && styles.chefCancelledDivider,
          ]}
        />
      ) : null}
      <View style={styles.lines}>
        {order.items.map((line) => (
          <View key={line.itemId} style={styles.lineRow}>
            <Text
              style={
                chefDeliveredView || chefCancelledView
                  ? styles.deliveredLineLabel
                  : styles.lineLabel
              }
            >
              {`${line.quantity}× ${line.name}`}
            </Text>
            <Text
              style={
                chefDeliveredView || chefCancelledView
                  ? styles.deliveredLineAmount
                  : styles.lineAmount
              }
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
          style={
            showCookingInstructionsLabel
              ? styles.chefOngoingCookingRequest
              : styles.cookingRequest
          }
        >
          {showCookingInstructionsLabel ? (
            <Text style={styles.chefOngoingCookingLabel}>
              {strings.orders.cookingInstructions}
            </Text>
          ) : null}
          <Text
            style={
              showCookingInstructionsLabel
                ? styles.chefOngoingCookingText
                : styles.cookingRequestText
            }
          >
            {order.cookingRequest}
          </Text>
        </View>
      ) : null}
      {chefCancelledView ? (
        <Text style={styles.deliveredAt}>
          {`${order.cancelledBy === 'chef' ? strings.orders.cancelledByEmployee : strings.orders.cancelledByCustomer} · ${strings.orders.refundEta}`}
        </Text>
      ) : chefDeliveredView ? (
        <Text style={styles.deliveredAt}>
          {`${strings.orders.deliveredAt} ${formatOrderClock(order.completedAt ?? order.createdAt)}`}
        </Text>
      ) : chefOngoingView ? (
        actionButtons
      ) : footerButton ? (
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
          onHoverIn={
            isReorderButton ? () => setReorderHovered(true) : undefined
          }
          onHoverOut={
            isReorderButton ? () => setReorderHovered(false) : undefined
          }
          style={({ pressed }) => [
            styles.footerBand,
            footerButton.tone === 'cancel' && useCompactCancelButton
              ? styles.footerCancelCompact
              : null,
            footerButton.tone === 'cancel' && useCompactCancelButton
              ? styles.footerCancelWeb
              : null,
            footerButton.tone === 'cancel' && !useCompactCancelButton
              ? styles.footerCancelMobile
              : null,
            isReorderButton
              ? styles.footerReorder
              : footerButton.tone === 'cancel'
                ? styles.footerCancel
                : footerButton.tone === 'plain'
                  ? styles.footerPlain
                  : styles.footerAccent,
            isReorderButton && reorderHovered && !isFooterDisabled
              ? styles.footerReorderHovered
              : null,
            isReorderButton && isFooterDisabled
              ? styles.footerReorderDisabled
              : !isReorderButton && isFooterDisabled
                ? styles.footerDisabled
                : null,
            pressed && !isFooterDisabled
              ? isReorderButton
                ? styles.footerReorderPressed
                : styles.footerPressed
              : null,
          ]}
        >
          {footerButton.busy ? (
            <LoadingArc
              size={16}
              testID="order-action-loading"
              color={
                isReorderButton && isFooterDisabled
                  ? theme.colors.disabled
                  : footerButton.tone === 'accent' || isReorderButton
                    ? theme.colors.textOnAccent
                    : theme.colors.cancelInk
              }
            />
          ) : null}
          <Text
            numberOfLines={1}
            style={[
              styles.footerLabel,
              isReorderButton
                ? styles.footerReorderLabel
                : footerButton.tone === 'cancel'
                  ? styles.footerCancelLabel
                  : footerButton.tone === 'plain'
                    ? styles.footerPlainLabel
                    : styles.footerAccentLabel,
              isReorderButton && isFooterDisabled
                ? styles.footerReorderDisabledLabel
                : null,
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
