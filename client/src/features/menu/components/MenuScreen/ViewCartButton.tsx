import { useMemo } from 'react';
import { Animated, Pressable, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ViewCartButton.styles';

export function ViewCartButton({
  compact,
  bottomInset,
  show,
  translateY,
  opacity,
  heightRef,
  onPress,
}: {
  compact: boolean;
  bottomInset: number;
  show: boolean;
  translateY: Animated.Value;
  opacity: Animated.Value;
  heightRef: { current: number };
  onPress: () => void;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, { compact, bottomInset }),
    [theme, compact, bottomInset],
  );

  return (
    <Animated.View
      testID="view-cart-anim"
      pointerEvents={show ? 'auto' : 'none'}
      style={{
        transform: [
          {
            translateY: translateY.interpolate({
              inputRange: [0, 1],
              outputRange: [0, heightRef.current || 64],
            }),
          },
        ],
        opacity,
      }}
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
