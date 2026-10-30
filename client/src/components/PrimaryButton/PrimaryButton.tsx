import { AppText as Text } from '../AppText/AppText';
import { ActivityIndicator, Pressable } from 'react-native';
import { useMemo } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './PrimaryButton.styles';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  titleStyle?: StyleProp<TextStyle>;
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  titleStyle,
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
        <ActivityIndicator color={theme.palette.white} />
      ) : (
        <Text style={[styles.title, titleStyle]}>{title}</Text>
      )}
    </Pressable>
  );
}
