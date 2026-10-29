import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { CartLine } from '../../../orders/types';
import { FoodImage } from '../FoodImage/FoodImage';
import {
  createStyles,
  STACK_OFFSET,
  STACK_THUMB,
} from './ViewCartButton.styles';

const MAX_STACK = 3;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function ViewCartButton({
  compact,
  bottomInset,
  show,
  progress,
  opacity,
  heightRef,
  lines = [],
  onPress,
}: {
  compact: boolean;
  bottomInset: number;
  show: boolean;
  progress: SharedValue<number>;
  opacity: SharedValue<number>;
  heightRef: { current: number };
  lines?: CartLine[];
  onPress: () => void;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, bottomInset }),
    [theme, compact, bottomInset],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          (1 - progress.value) *
          (heightRef.current || motion.cartBarHiddenOffset),
      },
    ],
    opacity: opacity.value,
  }));

  const stack = useMemo(
    () => lines.slice(0, MAX_STACK).map((line, index) => ({ line, index })),
    [lines],
  );

  const hasMore = lines.length > MAX_STACK;

  return (
    <Animated.View
      testID="view-cart-anim"
      pointerEvents={show ? 'auto' : 'none'}
      style={animatedStyle}
      onLayout={(e) => {
        heightRef.current = e.nativeEvent.layout.height;
      }}
    >
      <AnimatedPressable
        testID="view-cart-button"
        accessibilityRole="button"
        accessibilityLabel={strings.cart.viewCart}
        style={styles.cartButton}
        onPress={onPress}
      >
        <Feather
          name="shopping-cart"
          size={16}
          color={styles.cartButtonIcon.color}
        />
        <Text style={styles.cartButtonLabel}>{strings.cart.viewCart}</Text>

        {stack.length > 0 ? (
          <View
            testID="view-cart-stack"
            style={[
              styles.stack,
              { width: STACK_THUMB + (stack.length - 1) * STACK_OFFSET },
            ]}
          >
            {[...stack].reverse().map(({ line, index }) => (
              <View
                key={line.id}
                testID={`view-cart-thumb-${line.id}`}
                style={[styles.stackThumb, { left: index * STACK_OFFSET }]}
              >
                <FoodImage uri={line.imageUrl} label={line.name} />
              </View>
            ))}
          </View>
        ) : null}

        {hasMore ? (
          <View style={styles.moreChip} testID="view-cart-more">
            <Text style={styles.moreChipText}>{strings.cart.moreItems}</Text>
          </View>
        ) : null}
      </AnimatedPressable>
    </Animated.View>
  );
}
