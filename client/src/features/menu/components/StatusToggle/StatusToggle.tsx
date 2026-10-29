import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ServiceStatus } from '../../types';
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog';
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
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [isConfirmVisible, setConfirmVisible] = useState(false);
  const isOpen = status === 'open';
  const label = isOpen ? strings.menu.statusOpen : strings.menu.statusPaused;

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
        accessibilityLabel={strings.menu.serviceToggleAccessibilityLabel.replace(
          '{status}',
          label,
        )}
        accessibilityState={{ busy: isSaving }}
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
      <ConfirmDialog
        visible={isConfirmVisible}
        variant="info"
        title={
          isOpen
            ? strings.menu.pauseConfirmTitle
            : strings.menu.openConfirmTitle
        }
        body={
          isOpen ? strings.menu.pauseConfirmBody : strings.menu.openConfirmBody
        }
        confirmLabel={strings.menu.confirm}
        onConfirm={handleConfirm}
        onCancel={handleDismiss}
      />
    </>
  );
}
