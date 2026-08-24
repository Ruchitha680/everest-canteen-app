import { useMemo } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { useThemeColors } from '../../theme/useThemeColors';
import { createStyles } from './AppButton.styles';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  /** Optional test identifier for component/e2e tests. */
  testID?: string;
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  variant?: 'primary' | 'destructiveSoft' | 'destructiveOutline';
}

export function AppButton({
  label,
  onPress,
  testID,
  disabled = false,
  loading = false,
  loadingLabel,
  variant = 'primary',
}: AppButtonProps) {
  const palette = useThemeColors();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const busy = disabled || loading;
  const isSoftDestructive = variant === 'destructiveSoft';
  const isOutlineDestructive = variant === 'destructiveOutline';

  const handlePress = () => {
    if (!busy) {
      onPress();
    }
  };

  return (
    <Pressable
      style={[
        styles.button,
        isSoftDestructive ? styles.buttonDestructiveSoft : null,
        isOutlineDestructive ? styles.buttonDestructiveOutline : null,
        busy ? styles.buttonDisabled : null,
      ]}
      onPress={handlePress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      testID={testID}
    >
      {loading ? <ActivityIndicator color={palette.onPrimary} /> : null}
      <Text
        style={[
          styles.label,
          isSoftDestructive || isOutlineDestructive
            ? styles.labelDestructive
            : null,
        ]}
      >
        {loading && loadingLabel ? loadingLabel : label}
      </Text>
    </Pressable>
  );
}
