import { createPortal } from 'react-dom';
import { ActivityIndicator, Text } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './TicketDetailsModal.styles';

interface LoadingOverlayProps {
  a11yLabel: string;
}

/**
 * Web full-screen loader rendered into <body> via `position: fixed` so it
 * escapes every ancestor's overflow (the tickets ScrollView) and always covers
 * the whole viewport while ticket details are fetched.
 */
export function LoadingOverlay({ a11yLabel }: LoadingOverlayProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
        backgroundColor: theme.colors.overlay,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.md,
      }}
    >
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={styles.loadingLabel}>{a11yLabel}</Text>
    </div>,
    document.body,
  );
}
