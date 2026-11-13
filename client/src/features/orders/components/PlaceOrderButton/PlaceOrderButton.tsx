import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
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
  const isWideWeb = Platform.OS === 'web' && !responsive.isPhone;

  const styles = useMemo(
    () =>
      createStyles(
        theme,
        { scale: responsive.scale, gutter: responsive.gutter },
        bottomInset,
        isWideWeb,
      ),
    [theme, responsive.scale, responsive.gutter, bottomInset, isWideWeb],
  );

  const footerRow = (
    <View style={styles.row}>
      <View style={styles.totalBlock}>
        <Text style={styles.totalLabel}>{strings.orders.totalLabel}</Text>
        <Text style={styles.totalAmount} testID="place-order-amount">
          {amount}
        </Text>
      </View>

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
          <MaterialIcons
            name="arrow-forward"
            size={18}
            color={theme.colors.onPrimary}
            testID="place-order-arrow"
          />
        </View>
      </Pressable>
    </View>
  );

  return (
    <View style={styles.area} testID="place-order-footer">
      {isWideWeb ? (
        <View style={styles.bar} testID="place-order-footer-bar">
          {footerRow}
        </View>
      ) : (
        footerRow
      )}
    </View>
  );
}
