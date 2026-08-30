import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ServiceStatus } from '../../types';
import { createStyles } from './StatusToggle.styles';

interface StatusToggleProps {
  status: ServiceStatus;
  isSaving?: boolean;
  onToggle: () => void;
}

/**
 * Chef-only Open/Paused service pill. While a save is in flight the pill
 * dims, disables, and swaps its dot+label for a spinner (spec 006).
 */
export function StatusToggle({
  status,
  isSaving = false,
  onToggle,
}: StatusToggleProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const isOpen = status === 'open';
  const label = isOpen ? strings.menu.statusOpen : strings.menu.statusPaused;

  return (
    <Pressable
      testID="status-toggle"
      accessibilityRole="button"
      accessibilityLabel={`Service ${label}`}
      accessibilityState={{ busy: isSaving }}
      disabled={isSaving}
      onPress={onToggle}
      style={[
        styles.pill,
        isOpen ? styles.openPill : styles.pausedPill,
        isSaving && styles.savingPill,
      ]}
    >
      {isSaving ? (
        <ActivityIndicator
          testID="status-toggle-saving"
          size="small"
          color={isOpen ? theme.colors.green : theme.colors.delete}
        />
      ) : (
        <>
          <View
            testID={isOpen ? 'status-dot-open' : 'status-dot-paused'}
            style={[styles.dot, isOpen ? styles.openDot : styles.pausedDot]}
          />
          <Text
            style={[
              styles.label,
              isOpen ? styles.openLabel : styles.pausedLabel,
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}
