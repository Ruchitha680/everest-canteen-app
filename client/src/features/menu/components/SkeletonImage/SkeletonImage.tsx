import { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './SkeletonImage.styles';

interface SkeletonImageProps {
  desaturated?: boolean;
}

/**
 * Pulsing placeholder shown by FoodImage while a photo loads or when its
 * URI is missing/broken (spec 006, FR-2). Fills its positioned parent.
 */
export function SkeletonImage({ desaturated }: SkeletonImageProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const pulse = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.55,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [pulse]);

  return (
    <Animated.View
      testID="skeleton-image"
      style={[
        styles.block,
        StyleSheet.absoluteFill,
        { opacity: pulse },
        desaturated && styles.dimmed,
      ]}
    />
  );
}
