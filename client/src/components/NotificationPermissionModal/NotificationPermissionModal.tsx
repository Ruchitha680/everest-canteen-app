import {
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import strings from '../../constants/strings.json';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './NotificationPermissionModal.styles';

interface NotificationPermissionModalProps {
  visible: boolean;
  onClose: () => void;
  /** Popup title; defaults to the Orders 'enable' copy. */
  title?: string;
  /** Popup body; defaults to the Orders 'enable' copy. */
  body?: string;
}

const CLOSE_ICON_SIZE = 22;
const CLOSE_ICON_COLOR = '#858BA5';

/**
 * Web-only modal that explains a browser notification-permission situation the
 * app cannot resolve by itself (granting or revoking permission can only be
 * done through the browser's own settings). Purely presentational - visibility
 * is owned by the caller and the copy is passed in so both the Orders enable
 * and Profile disable messages reuse this popup.
 */
export function NotificationPermissionModal({
  visible,
  onClose,
  title = strings.orders.notificationPopupTitle,
  body = strings.orders.notificationPopupBody,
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
