import { AppText as Text } from '../AppText/AppText';
import { useMemo, useRef } from 'react';
import {
  Pressable,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../../theme/motion';
import strings from '../../constants/strings.json';
import { useActiveColorScheme, useTheme } from '../../theme/ThemeProvider';
import { haptics } from '../../utils/haptics';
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
  const activeScheme = useActiveColorScheme();
  const styles = useMemo(
    () => createStyles(theme, activeScheme === 'dark'),
    [theme, activeScheme],
  );

  const enforcedMin = min !== undefined && min > 1;
  const effectiveMin = allowEmpty ? (enforcedMin ? (min as number) : 0) : min;
  const decrementFloor = collapseAtMin && allowEmpty ? 0 : effectiveMin;

  const atMin = decrementFloor !== undefined && quantity <= decrementFloor;
  const atMax = max !== undefined && quantity >= max;
  const sharedAnchorRef = useRef<React.ElementRef<typeof Pressable>>(null);

  const countScale = useSharedValue(1);
  const countStyle = useAnimatedStyle(() => ({
    transform: [{ scale: countScale.value }],
  }));

  function bumpCount(): void {
    countScale.value = withTiming(1.12, {
      duration: motion.duration.short1,
    });
    countScale.value = withSpring(1, motion.spring.fast);
  }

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
          accessibilityLabel={strings.common.decreaseQuantity}
          accessibilityState={{ disabled: disabled || atMin }}
          disabled={disabled}
          onPress={
            disabled || atMin
              ? undefined
              : () => {
                  bumpCount();
                  haptics.light();
                  onDecrement();
                }
          }
          style={[styles.step, (disabled || atMin) && styles.actionDisabled]}
        >
          <Text
            testID={`${testID}-decrement-symbol`}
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

      <Animated.Text
        testID={`${testID}-count`}
        style={[
          styles.count,
          styleOverrides?.count,
          disabled && styles.textDisabled,
          countStyle,
        ]}
      >
        {quantity}
      </Animated.Text>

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
          accessibilityLabel={strings.common.increaseQuantity}
          accessibilityState={{ disabled: disabled || atMax }}
          disabled={disabled}
          onPress={
            disabled || atMax
              ? undefined
              : () => {
                  bumpCount();
                  haptics.light();
                  onIncrement();
                }
          }
          style={[styles.step, (disabled || atMax) && styles.actionDisabled]}
        >
          <Text
            testID={`${testID}-increment-symbol`}
            style={[
              styles.symbol,
              styles.incrementSymbol,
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
