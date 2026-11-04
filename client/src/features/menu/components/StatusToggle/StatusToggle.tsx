import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ServiceStatus } from '../../types';
import { ServiceStatusDialog } from './ServiceStatusDialog';
import { createStyles } from './StatusToggle.styles';

interface StatusToggleProps {
  status: ServiceStatus;
  isSaving?: boolean;
  onToggle: () => void;
}

export function StatusToggle({
  status,
  isSaving = false,
  onToggle,
}: StatusToggleProps) {
  const theme = useTheme();
  const iconSize = theme.typography.size.xs;
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [isConfirmVisible, setConfirmVisible] = useState(false);
  const isOpen = status === 'open';
  const label = isOpen ? strings.menu.statusOpen : strings.menu.statusPaused;
  const accessibilityLabel = isOpen
    ? strings.menu.serviceToggleOpenAccessibilityLabel
    : strings.menu.serviceTogglePausedAccessibilityLabel;
  const foregroundColor = isOpen
    ? theme.colors.statusOpenText
    : theme.colors.statusPausedText;

  function handleRequestToggle() {
    setConfirmVisible(true);
  }

  function handleDismiss() {
    setConfirmVisible(false);
  }

  function handleConfirm() {
    setConfirmVisible(false);
    onToggle();
  }

  return (
    <>
      <Pressable
        testID="status-toggle"
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ busy: isSaving, disabled: isSaving }}
        disabled={isSaving}
        onPress={handleRequestToggle}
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
            color={foregroundColor}
          />
        ) : (
          <>
            {isOpen ? (
              <Feather
                testID="status-icon-open"
                name="check"
                size={iconSize}
                color={foregroundColor}
                style={styles.icon}
              />
            ) : (
              <Feather
                testID="status-icon-paused"
                name="pause"
                size={iconSize}
                color={foregroundColor}
                style={styles.icon}
              />
            )}
            <Text
              numberOfLines={1}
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
      <ServiceStatusDialog
        visible={isConfirmVisible}
        nextStatus={isOpen ? 'paused' : 'open'}
        onConfirm={handleConfirm}
        onCancel={handleDismiss}
      />
    </>
  );
}
