import {
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './NotificationPermissionModal.styles';

interface NotificationPermissionModalProps {
  visible: boolean;
  onClose: () => void;
}

const CLOSE_ICON_SIZE = 22;
const CLOSE_ICON_COLOR = '#858BA5';

/**
 * Web-only modal shown when the user taps 'Enable' on the Orders-Ongoing
 * notification banner. Browser notification permission can only be granted
 * through the browser's own prompt, so the modal simply instructs the user
 * where to allow it. Purely presentational - visibility is owned by the
 * OrdersScreen.
 */
export function NotificationPermissionModal({
  visible,
  onClose,
}: NotificationPermissionModalProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(theme, width);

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
            {strings.orders.notificationPopupTitle}
          </Text>
          <Text style={styles.body} testID="notification-popup-body">
            {strings.orders.notificationPopupBody}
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
