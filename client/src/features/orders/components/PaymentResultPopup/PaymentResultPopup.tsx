import { AppText as Text } from '../../../../components/AppText/AppText';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import strings from '../../../../constants/strings.json';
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
  const [cardVisible, setCardVisible] = useState(false);
  const hadPopupRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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
            {popup.variant !== 'success' && (
              <Pressable
                onPress={onClose}
                style={styles.dismissButton}
                accessibilityRole="button"
                accessibilityLabel={strings.common.dismiss}
                hitSlop={8}
                testID={`${testID}-dismiss`}
              >
                <MaterialIcons
                  name="close"
                  size={14}
                  color={theme.colors.delete}
                />
              </Pressable>
            )}

            <View style={styles.iconCircle}>
              <MaterialIcons
                name={popup.variant === 'success' ? 'check-circle' : 'error'}
                size={responsive.scale(26)}
                color={
                  popup.variant === 'success'
                    ? theme.colors.success
                    : theme.colors.delete
                }
                testID="payment-result-icon"
              />
            </View>
            <Text style={styles.title}>{popup.title}</Text>
            <Text style={styles.message} numberOfLines={3}>
              {popup.message}
            </Text>
          </View>
        )}
      </Pressable>
    </Modal>
  );
}
