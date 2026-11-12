import { AppText as Text } from '../AppText/AppText';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { useResponsive } from '../../utils/responsive';
import { createStyles } from './AppButton.styles';

export type AppButtonVariant =
  | 'primary'
  | 'destructiveSoft'
  | 'destructiveOutline'
  | 'profileSignOut'
  | 'profileDelete';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  testID?: string;
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  variant?: AppButtonVariant;
  labelStyle?: StyleProp<TextStyle>;
  borderRadius?: number;
  minHeight?: number;
  disabledBackgroundColor?: string;
  disabledLabelColor?: string;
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
  borderRadius,
  minHeight,
  disabledBackgroundColor,
  disabledLabelColor,
}: AppButtonProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, responsive),
    [theme, responsive],
  );
  const busy = disabled || loading;
  const isSoftDestructive = variant === 'destructiveSoft';
  const isOutlineDestructive = variant === 'destructiveOutline';
  const isProfileSignOut = variant === 'profileSignOut';
  const isProfileDelete = variant === 'profileDelete';
  const isProfileVariant = isProfileSignOut || isProfileDelete;
  const isDestructive =
    isSoftDestructive || isOutlineDestructive || isProfileVariant;
  const loadingColor = isProfileSignOut
    ? theme.colors.profileSignOutText
    : isProfileDelete
      ? theme.colors.profileDeleteText
      : isDestructive
        ? theme.colors.accent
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
        minHeight !== undefined ? { minHeight } : null,
        borderRadius !== undefined ? { borderRadius } : null,
        isProfileVariant ? styles.buttonProfile : null,
        isSoftDestructive ? styles.buttonDestructiveSoft : null,
        isOutlineDestructive ? styles.buttonDestructiveOutline : null,
        isProfileSignOut ? styles.buttonProfileSignOut : null,
        isProfileDelete ? styles.buttonProfileDelete : null,
        busy ? styles.buttonDisabled : null,
        busy && disabledBackgroundColor
          ? { backgroundColor: disabledBackgroundColor, opacity: 1 }
          : null,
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
          isDestructive ? styles.labelDestructive : null,
          isProfileVariant ? styles.labelProfile : null,
          isProfileSignOut ? styles.labelProfileSignOut : null,
          isProfileDelete ? styles.labelProfileDelete : null,
          labelStyle,
          busy && disabledLabelColor ? { color: disabledLabelColor } : null,
        ]}
      >
        {loading && loadingLabel ? loadingLabel : label}
      </Text>
    </Pressable>
  );
}
