import { AppText as Text } from '../../../../components/AppText/AppText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import strings from '../../../../constants/strings.json';
import { useResponsive } from '../../../../utils/responsive';
import type { PaymentPopup } from '../../types';
import { createStyles } from './PaymentResultPopup.styles';

interface PaymentResultPopupProps {
  popup: PaymentPopup | null;
  amount?: string;
  onClose: () => void;
  onRetry?: () => void;
  onKeepBrowsing?: () => void;
  testID?: string;
}

export function PaymentResultPopup({
  popup,
  amount = '',
  onClose,
  onRetry = onClose,
  onKeepBrowsing = onClose,
  testID = 'payment-result-popup',
}: PaymentResultPopupProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const [cardVisible, setCardVisible] = useState(false);
  const hadPopupRef = useRef(false);

  useEffect(() => {
    const hadPopup = hadPopupRef.current;
    hadPopupRef.current = popup !== null;

    if (!popup) {
      setCardVisible(false);
      return;
    }

    if (hadPopup) {
      setCardVisible(true);
      return;
    }

    setCardVisible(false);
    const reveal = setTimeout(() => setCardVisible(true), 50);
    return () => clearTimeout(reveal);
  }, [popup]);

  const styles = useMemo(
    () => createStyles(theme, popup?.variant ?? 'error', responsive),
    [theme, popup?.variant, responsive.width],
  );

  return (
    <Modal
      transparent
      visible={!!popup}
      animationType="fade"
      onRequestClose={onClose}
      testID="payment-result-modal"
    >
      <Pressable
        style={styles.overlay}
        onPress={onClose}
        testID="payment-result-overlay"
      >
        {popup && (
          <View
            style={[styles.square, cardVisible && styles.squareVisible]}
            accessibilityRole="alert"
            testID={testID}
          >
            <View style={styles.iconCircle}>
              <MaterialIcons
                name={popup.variant === 'success' ? 'check' : 'error-outline'}
                size={responsive.scale(popup.variant === 'success' ? 20 : 36)}
                color={
                  popup.variant === 'success'
                    ? theme.colors.success
                    : theme.colors.delete
                }
                testID="payment-result-icon"
              />
            </View>
            <Text style={styles.title}>
              {popup.variant === 'error'
                ? strings.payments.paymentFailedTitle
                : popup.title}
            </Text>
            <Text style={styles.message}>
              {popup.variant === 'error'
                ? strings.payments.paymentFailed
                : popup.message}
            </Text>
            {popup.variant === 'success' ? (
              <View style={styles.amountRow}>
                <Text style={styles.amountLabel}>
                  {strings.payments.amountPaid}
                </Text>
                <Text style={styles.amountValue}>{amount}</Text>
              </View>
            ) : null}
            <View style={styles.actions} testID="payment-result-actions">
              <Pressable
                onPress={(event) => {
                  event?.stopPropagation?.();
                  (popup.variant === 'success' ? onKeepBrowsing : onClose)();
                }}
                style={styles.secondaryButton}
                accessibilityRole="button"
                testID={`${testID}-secondary-action`}
              >
                <Text style={styles.secondaryButtonText}>
                  {popup.variant === 'success'
                    ? strings.payments.keepBrowsing
                    : strings.common.close}
                </Text>
              </Pressable>
              <Pressable
                onPress={(event) => {
                  event?.stopPropagation?.();
                  (popup.variant === 'success' ? onClose : onRetry)();
                }}
                style={styles.primaryButton}
                accessibilityRole="button"
                testID={`${testID}-primary-action`}
              >
                <Text style={styles.primaryButtonText}>
                  {popup.variant === 'success'
                    ? strings.payments.viewOrder
                    : strings.payments.retry}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </Pressable>
    </Modal>
  );
}
