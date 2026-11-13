import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText as Text } from '../../../../components/AppText/AppText';
import { AppModal } from '../../../../components/AppModal/AppModal';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { OrderSummary } from '../../types';
import { formatOrderAmount } from '../../services/formatOrderAmount';
import type { ChefCancellationReason } from '../../../kitchen/types';
import { createStyles } from './OrderCancellationDialog.styles';

interface OrderCancellationDialogProps {
  visible: boolean;
  order: OrderSummary | null;
  actor: 'user' | 'chef';
  loading: boolean;
  onCancel: () => void;
  onConfirm: (reason?: ChefCancellationReason) => void;
}

const CHEF_REASONS: Array<{
  key: ChefCancellationReason;
  label: string;
}> = [
  { key: 'out_of_stock', label: strings.kitchen.cancelReasonOutOfStock },
  { key: 'closing_early', label: strings.kitchen.cancelReasonClosingEarly },
  { key: 'other_issue', label: strings.kitchen.cancelReasonOther },
];

export function OrderCancellationDialog({
  visible,
  order,
  actor,
  loading,
  onCancel,
  onConfirm,
}: OrderCancellationDialogProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [selectedReason, setSelectedReason] =
    useState<ChefCancellationReason | null>(null);

  useEffect(() => {
    if (visible) setSelectedReason(null);
  }, [visible, order?.orderId]);

  const isChef = actor === 'chef';
  const itemSummary = order
    ? order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')
    : '';
  const chefBody = order
    ? `${order.orderId} · ${itemSummary} · ${formatOrderAmount(order.amountPaise)}. ${strings.kitchen.cancelDialogBody.replace('{amount}', formatOrderAmount(order.amountPaise))} ${strings.kitchen.cancelReasonPrompt}`
    : '';
  const userBody = order
    ? strings.orders.cancelDialogBody.replace(
        '{amount}',
        formatOrderAmount(order.amountPaise),
      )
    : '';
  const confirmDisabled = loading || (isChef && !selectedReason);

  return (
    <AppModal
      visible={visible}
      onClose={onCancel}
      maxWidth={theme.dimensions.orderCancellationDialogMaxWidth}
      dialogPaddingVertical={theme.spacing.xl}
      dialogRadius={theme.radius.field}
      presentation="dialog"
    >
      <View style={styles.content} testID="order-cancellation-dialog">
        <Text style={styles.title}>
          {isChef
            ? strings.kitchen.cancelDialogTitle
            : strings.orders.cancelDialogTitle}
        </Text>
        <Text style={styles.body}>{isChef ? chefBody : userBody}</Text>

        {isChef ? (
          <View style={styles.reasons}>
            {CHEF_REASONS.map((reason, index) => {
              const selected = selectedReason === reason.key;
              return (
                <Pressable
                  key={reason.key}
                  testID={`cancel-reason-${index}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedReason(reason.key)}
                  style={[
                    styles.reason,
                    selected ? styles.reasonSelected : null,
                  ]}
                >
                  <Text style={styles.reasonLabel}>{reason.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            testID="confirm-delete-cancel"
            accessibilityRole="button"
            accessibilityLabel={strings.orders.keepOrderAction}
            onPress={onCancel}
            style={[styles.button, styles.keepButton]}
          >
            <Text style={styles.buttonLabel}>
              {strings.orders.keepOrderAction}
            </Text>
          </Pressable>
          <Pressable
            testID="confirm-delete-accept"
            accessibilityRole="button"
            accessibilityLabel={
              isChef
                ? strings.kitchen.cancelOrderConfirm
                : strings.orders.cancelOrderConfirm
            }
            accessibilityState={{ disabled: confirmDisabled }}
            disabled={confirmDisabled}
            onPress={() => onConfirm(selectedReason ?? undefined)}
            style={[
              styles.button,
              styles.confirmButton,
              confirmDisabled ? styles.confirmDisabled : null,
            ]}
          >
            {loading ? (
              <ActivityIndicator color={theme.colors.onPrimary} />
            ) : (
              <Text style={styles.confirmLabel}>
                {isChef
                  ? strings.kitchen.cancelOrderConfirm
                  : strings.orders.cancelOrderConfirm}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </AppModal>
  );
}
