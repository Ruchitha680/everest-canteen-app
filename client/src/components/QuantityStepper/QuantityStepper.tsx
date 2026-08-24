import {
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { createStyles } from './QuantityStepper.styles';

export interface QuantityStepperStyleOverrides {
  pill?: StyleProp<ViewStyle>;
  symbol?: StyleProp<TextStyle>;
  count?: StyleProp<TextStyle>;
}

interface QuantityStepperProps {
  quantity: number;
  onIncrement: () => void;
  onDecrement: () => void;
  disabled?: boolean;
  /** Hard floor: "−" no-ops (and renders disabled) at this count. */
  min?: number;
  /** Hard ceiling: "+" no-ops (and renders disabled) at this count. */
  max?: number;
  testID?: string;
  styleOverrides?: QuantityStepperStyleOverrides;
}

/**
 * Compact − / count / + pill anchored to the bottom-right of an item card,
 * feeding the shared cart. Quantity is clamped at zero by the cart context,
 * so rapid taps can never go negative (spec 006). Optional min/max bounds
 * disable the corresponding button at the edges (e.g. the Min Qty field's
 * 1–20 range) without changing any other behavior.
 */
export function QuantityStepper({
  quantity,
  onIncrement,
  onDecrement,
  disabled = false,
  min,
  max,
  testID = 'quantity-stepper',
  styleOverrides,
}: QuantityStepperProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const atMin = min !== undefined && quantity <= min;
  const atMax = max !== undefined && quantity >= max;

  return (
    <View
      testID={testID}
      style={[
        styles.pill,
        styleOverrides?.pill,
        disabled && styles.pillDisabled,
      ]}
    >
      <Pressable
        testID={`${testID}-decrement`}
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        accessibilityState={{ disabled: disabled || atMin }}
        disabled={disabled || atMin}
        onPress={onDecrement}
        style={[styles.step, (disabled || atMin) && styles.actionDisabled]}
      >
        <Text
          style={[
            styles.symbol,
            styleOverrides?.symbol,
            (disabled || atMin) && styles.textDisabled,
          ]}
        >
          −
        </Text>
      </Pressable>
      <Text
        testID={`${testID}-count`}
        style={[
          styles.count,
          styleOverrides?.count,
          disabled && styles.textDisabled,
        ]}
      >
        {quantity}
      </Text>
      <Pressable
        testID={`${testID}-increment`}
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        accessibilityState={{ disabled: disabled || atMax }}
        disabled={disabled || atMax}
        onPress={onIncrement}
        style={[styles.step, (disabled || atMax) && styles.actionDisabled]}
      >
        <Text
          style={[
            styles.symbol,
            styleOverrides?.symbol,
            (disabled || atMax) && styles.textDisabled,
          ]}
        >
          +
        </Text>
      </Pressable>
    </View>
  );
}
