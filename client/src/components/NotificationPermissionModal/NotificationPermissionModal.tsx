import { AppText as Text } from '../AppText/AppText';
import { useMemo } from 'react';
import { Modal, Pressable, useWindowDimensions, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import strings from '../../constants/strings.json';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './NotificationPermissionModal.styles';

interface NotificationPermissionModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  body?: string;
}

const CLOSE_ICON_SIZE = 22;
const CLOSE_ICON_COLOR = '#858BA5';

export function NotificationPermissionModal({
  visible,
  onClose,
  title = strings.orders.notificationPopupTitle,
  body = strings.orders.notificationPopupBody,
}: NotificationPermissionModalProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const styles = useMemo(() => createStyles(theme, width), [theme, width]);

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      testID="notification-permission-modal"
    >
      <View style={styles.overlay} testID="notification-popup-overlay">
        <View style={styles.card} testID="notification-popup-card">
          <Text style={styles.heading} testID="notification-popup-title">
            {title}
          </Text>
          <Text style={styles.body} testID="notification-popup-body">
            {body}
          </Text>

          <Pressable
            testID="notification-popup-close"
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={strings.orders.notificationPopupCloseLabel}
            hitSlop={8}
            style={styles.closeButton}
          >
            <MaterialIcons
              name="close"
              size={CLOSE_ICON_SIZE}
              color={CLOSE_ICON_COLOR}
            />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
