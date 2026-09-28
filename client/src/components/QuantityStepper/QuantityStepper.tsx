import {
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { Tooltip } from '../Tooltip/Tooltip';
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
  min?: number;
  max?: number;
  minTooltip?: string;
  maxTooltip?: string;
  testID?: string;
  styleOverrides?: QuantityStepperStyleOverrides;
}

export function QuantityStepper({
  quantity,
  onIncrement,
  onDecrement,
  disabled = false,
  min,
  max,
  minTooltip,
  maxTooltip,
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
      <Tooltip
        content={atMin ? (minTooltip ?? '') : ''}
        testID={`${testID}-decrement-tooltip`}
      >
        <Pressable
          testID={`${testID}-decrement`}
          accessibilityRole="button"
          accessibilityLabel="Decrease quantity"
          accessibilityState={{ disabled: disabled || atMin }}
          disabled={disabled}
          onPress={disabled || atMin ? undefined : onDecrement}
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
      </Tooltip>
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
      <Tooltip
        content={atMax ? (maxTooltip ?? '') : ''}
        testID={`${testID}-increment-tooltip`}
      >
        <Pressable
          testID={`${testID}-increment`}
          accessibilityRole="button"
          accessibilityLabel="Increase quantity"
          accessibilityState={{ disabled: disabled || atMax }}
          disabled={disabled}
          onPress={disabled || atMax ? undefined : onIncrement}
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
      </Tooltip>
    </View>
  );
}
