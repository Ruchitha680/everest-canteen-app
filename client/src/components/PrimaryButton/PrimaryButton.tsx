import { ActivityIndicator, Pressable, Text } from 'react-native';
import { useMemo } from 'react';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './PrimaryButton.styles';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
}: PrimaryButtonProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const inactive = loading || disabled;

  return (
    <Pressable
      style={[styles.button, inactive ? styles.disabled : null]}
      onPress={() => {
        if (!inactive) {
          onPress();
        }
      }}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator color={theme.colors.textPrimary} />
      ) : (
        <Text style={styles.title}>{title}</Text>
      )}
    </Pressable>
  );
}
