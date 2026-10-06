import { useMemo, useRef } from 'react';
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

export interface QuantityStepperProps {
  quantity: number;
  onIncrement: () => void;
  onDecrement: () => void;
  disabled?: boolean;
  min?: number;
  allowEmpty?: boolean;
  collapseAtMin?: boolean;
  max?: number;
  minTooltip?: string;
  maxTooltip?: string;
  tooltipMaxWidth?: number;
  testID?: string;
  styleOverrides?: QuantityStepperStyleOverrides;
}

export function QuantityStepper({
  quantity,
  onIncrement,
  onDecrement,
  disabled = false,
  min,
  allowEmpty = false,
  collapseAtMin = false,
  max,
  minTooltip,
  maxTooltip,
  tooltipMaxWidth,
  testID = 'quantity-stepper',
  styleOverrides,
}: QuantityStepperProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const enforcedMin = min !== undefined && min > 1;
  const effectiveMin = allowEmpty ? (enforcedMin ? (min as number) : 0) : min;
  const decrementFloor = collapseAtMin && allowEmpty ? 0 : effectiveMin;

  const atMin = decrementFloor !== undefined && quantity <= decrementFloor;
  const atMax = max !== undefined && quantity >= max;
  const sharedAnchorRef = useRef<React.ElementRef<typeof Pressable>>(null);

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
        content={enforcedMin && atMin ? (minTooltip ?? '') : ''}
        maxWidth={tooltipMaxWidth}
        anchorRef={sharedAnchorRef}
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
        maxWidth={tooltipMaxWidth}
        anchorRef={sharedAnchorRef}
        testID={`${testID}-increment-tooltip`}
      >
        <Pressable
          testID={`${testID}-increment`}
          ref={sharedAnchorRef}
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
