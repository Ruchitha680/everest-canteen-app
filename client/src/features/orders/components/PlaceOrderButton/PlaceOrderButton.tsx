import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { useResponsive } from '../../../../utils/responsive';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './PlaceOrderButton.styles';

interface PlaceOrderButtonProps {
  label: string;
  amount: string;
  disabled: boolean;
  paused?: boolean;
  onPress: () => void;
  bottomInset?: number;
}

export function PlaceOrderButton({
  label,
  amount,
  disabled,
  paused = false,
  onPress,
  bottomInset = 0,
}: PlaceOrderButtonProps) {
  const theme = useTheme();
  const responsive = useResponsive();

  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale }, bottomInset),
    [theme, responsive.scale, bottomInset],
  );

  return (
    <View style={styles.area} testID="place-order-footer">
      <Pressable
        testID="place-order-button"
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label} · ${amount}`}
        accessibilityState={{ disabled }}
        style={(state) => {
          const { pressed, hovered } = state as typeof state & {
            hovered?: boolean;
          };

          return [
            styles.button,
            (hovered || pressed) && styles.buttonHovered,
            disabled && styles.buttonDisabled,
            disabled && paused && styles.buttonPaused,
          ];
        }}
      >
        <View style={styles.content}>
          <Text style={styles.label} testID="place-order-label">
            {label}
          </Text>
          <Text style={styles.amount} testID="place-order-amount">
            {amount}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}
