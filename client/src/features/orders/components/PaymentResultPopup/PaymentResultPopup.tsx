import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { PaymentPopup } from '../../types';
import { createStyles } from './PaymentResultPopup.styles';

const SUCCESS_AUTO_DISMISS_MS = 4000;

interface PaymentResultPopupProps {
  popup: PaymentPopup | null;
  onClose: () => void;
  testID?: string;
}

export function PaymentResultPopup({
  popup,
  onClose,
  testID = 'payment-result-popup',
}: PaymentResultPopupProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const [visible, setVisible] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!popup) {
      return;
    }
    setVisible(false);
    const reveal = setTimeout(() => setVisible(true), 50);
    return () => clearTimeout(reveal);
  }, [popup]);

  useEffect(() => {
    if (!popup || popup.variant !== 'success') {
      return;
    }
    const dismiss = setTimeout(
      () => onCloseRef.current(),
      SUCCESS_AUTO_DISMISS_MS,
    );
    return () => clearTimeout(dismiss);
  }, [popup]);

  if (!popup) {
    return null;
  }

  const styles = createStyles(theme, popup.variant, responsive);
  const iconName = popup.variant === 'success' ? 'check-circle' : 'error';
  const accent =
    popup.variant === 'success' ? theme.colors.success : theme.colors.delete;

  return (
    <View
      style={styles.overlay}
      pointerEvents="box-none"
      testID="payment-result-overlay"
    >
      <View
        style={[styles.square, visible && styles.squareVisible]}
        accessibilityRole="alert"
        testID={testID}
      >
        {popup.variant !== 'success' && (
          <Pressable
            onPress={onClose}
            style={styles.dismissButton}
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
            hitSlop={8}
            testID={`${testID}-dismiss`}
          >
            <MaterialIcons name="close" size={14} color={theme.colors.delete} />
          </Pressable>
        )}

        <View style={styles.iconCircle}>
          <MaterialIcons
            name={iconName}
            size={responsive.scale(26)}
            color={accent}
            testID="payment-result-icon"
          />
        </View>
        <Text style={styles.title}>{popup.title}</Text>
        <Text style={styles.message} numberOfLines={3}>
          {popup.message}
        </Text>
      </View>
    </View>
  );
}
