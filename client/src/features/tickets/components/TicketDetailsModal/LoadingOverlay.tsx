import { ActivityIndicator, Modal, Text, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './TicketDetailsModal.styles';

interface LoadingOverlayProps {
  a11yLabel: string;
  onRequestClose?: () => void;
}

/**
 * Full-screen loader shown while ticket details are fetched. Rendered in a
 * transparent native Modal so it dims the entire screen (header and tab bar
 * included) on every platform; the details card mounts only once content is
 * ready, so the loader and the card never overlap.
 */
export function LoadingOverlay({
  a11yLabel,
  onRequestClose,
}: LoadingOverlayProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={onRequestClose}
    >
      <View style={styles.loadingOverlay} testID="ticket-details-loading">
        <ActivityIndicator size="large" color={theme.colors.accent} />
        <Text style={styles.loadingLabel}>{a11yLabel}</Text>
      </View>
    </Modal>
  );
}
