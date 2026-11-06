import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ViewCartButton.styles';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function ViewCartButton({
  compact,
  bottomInset,
  show,
  progress,
  opacity,
  heightRef,
  onPress,
}: {
  compact: boolean;
  bottomInset: number;
  show: boolean;
  progress: SharedValue<number>;
  opacity: SharedValue<number>;
  heightRef: { current: number };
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
        <Feather
          name="chevron-right"
          size={22}
          color={styles.cartButtonIcon.color}
        />
      </AnimatedPressable>
    </Animated.View>
  );
}
