import { ActivityIndicator, Text, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './TicketDetailsModal.styles';

interface LoadingOverlayProps {
  a11yLabel: string;
}

export function LoadingOverlay({ a11yLabel }: LoadingOverlayProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  return (
    <View style={styles.loadingOverlay} testID="ticket-details-loading">
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={styles.loadingLabel}>{a11yLabel}</Text>
    </View>
  );
}
