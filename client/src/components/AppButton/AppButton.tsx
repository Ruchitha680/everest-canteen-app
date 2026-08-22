import { useMemo } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import { useThemeColors } from '../../theme/useThemeColors';
import { createStyles } from './AppButton.styles';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
}

export function AppButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  loadingLabel,
}: AppButtonProps) {
  const palette = useThemeColors();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const busy = disabled || loading;

  const handlePress = () => {
    if (!busy) {
      onPress();
    }
  };

  return (
    <Pressable
      style={[styles.button, busy ? styles.buttonDisabled : null]}
      onPress={handlePress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
    >
      {loading ? <ActivityIndicator color={palette.onPrimary} /> : null}
      <Text style={busy ? styles.labelDisabled : styles.label}>
        {loading && loadingLabel ? loadingLabel : label}
      </Text>
    </Pressable>
  );
}
