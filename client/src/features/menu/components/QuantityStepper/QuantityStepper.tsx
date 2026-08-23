import { Pressable, Text, View } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './QuantityStepper.styles';

interface QuantityStepperProps {
  quantity: number;
  onIncrement: () => void;
  onDecrement: () => void;
  disabled?: boolean;
  testID?: string;
}

/**
 * Compact − / count / + pill anchored to the bottom-right of an item card,
 * feeding the shared cart. Quantity is clamped at zero by the cart context,
 * so rapid taps can never go negative (spec 006).
 */
export function QuantityStepper({
  quantity,
  onIncrement,
  onDecrement,
  disabled = false,
  testID = 'quantity-stepper',
}: QuantityStepperProps) {
  const theme = useTheme();
  const styles = createStyles(theme);

  return (
    <View
      testID={testID}
      style={[styles.pill, disabled && styles.pillDisabled]}
    >
      <Pressable
        testID={`${testID}-decrement`}
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        disabled={disabled}
        onPress={onDecrement}
        style={[styles.step, disabled && styles.actionDisabled]}
      >
        <Text style={[styles.symbol, disabled && styles.textDisabled]}>−</Text>
      </Pressable>
      <Text
        testID={`${testID}-count`}
        style={[styles.count, disabled && styles.textDisabled]}
      >
        {quantity}
      </Text>
      <Pressable
        testID={`${testID}-increment`}
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        disabled={disabled}
        onPress={onIncrement}
        style={[styles.step, disabled && styles.actionDisabled]}
      >
        <Text style={[styles.symbol, disabled && styles.textDisabled]}>+</Text>
      </Pressable>
    </View>
  );
}
