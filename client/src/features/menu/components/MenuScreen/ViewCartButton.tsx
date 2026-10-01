import { Pressable, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ViewCartButton.styles';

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
  const styles = createStyles(theme, { compact, bottomInset });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        // Fully below its resting place when hidden, but only just: enough to
        // clear the button's own shadow without a long travel.
        // `progress` is 0 hidden and 1 on screen, so the travel has to be the
        // distance left over, not the distance covered.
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
      <Pressable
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
      </Pressable>
    </Animated.View>
  );
}
