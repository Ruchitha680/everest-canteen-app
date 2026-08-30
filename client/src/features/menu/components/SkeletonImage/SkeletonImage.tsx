import { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './SkeletonImage.styles';

interface SkeletonImageProps {
  desaturated?: boolean;
  /**
   * True when there is no real photo behind this block (item created without
   * an image, or its URI failed). Renders the same neutral block as a calm,
   * non-pulsing placeholder with the app's food glyph instead of the loading
   * shimmer.
   */
  missing?: boolean;
}

/**
 * Placeholder shown by FoodImage while a photo loads or when the URI is
 * missing/broken (spec 006, FR-2). Fills its positioned parent; one shared
 * look on chef and user sides, light and dark mode.
 */
export function SkeletonImage({
  desaturated,
  missing = false,
}: SkeletonImageProps) {
  const theme = useTheme();
  const styles = createStyles(theme);
  const pulse = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    if (missing) {
      return;
    }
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
  }, [pulse, missing]);

  return (
    <Animated.View
      testID="skeleton-image"
      style={[
        styles.block,
        StyleSheet.absoluteFill,
        { opacity: missing ? 1 : pulse },
        desaturated && styles.dimmed,
      ]}
    >
      {missing ? (
        <MaterialCommunityIcons
          name="food"
          size={theme.typography.size.xl + theme.spacing.lg}
          color={theme.colors.muted}
        />
      ) : null}
    </Animated.View>
  );
}
