import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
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
  /** Optional label typography override (e.g. to match a page's primary CTA). */
  labelStyle?: StyleProp<TextStyle>;
}

export function AppButton({
  label,
  onPress,
  testID,
  disabled = false,
  loading = false,
  loadingLabel,
  variant = 'primary',
  labelStyle,
}: AppButtonProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const busy = disabled || loading;
  const isSoftDestructive = variant === 'destructiveSoft';
  const isOutlineDestructive = variant === 'destructiveOutline';
  const loadingColor =
    isSoftDestructive || isOutlineDestructive
      ? theme.colors.warning
      : theme.colors.textOnAccent;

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
      {loading ? <ActivityIndicator color={loadingColor} /> : null}
      <Text
        style={[
          styles.label,
          isSoftDestructive || isOutlineDestructive
            ? styles.labelDestructive
            : null,
          labelStyle,
        ]}
      >
        {loading && loadingLabel ? loadingLabel : label}
      </Text>
    </Pressable>
  );
}
