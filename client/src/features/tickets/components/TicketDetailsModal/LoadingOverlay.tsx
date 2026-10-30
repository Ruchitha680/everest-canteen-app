import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './TicketDetailsModal.styles';

interface LoadingOverlayProps {
  a11yLabel: string;
  onRequestClose?: () => void;
}

export function LoadingOverlay({
  a11yLabel,
  onRequestClose,
}: LoadingOverlayProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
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
