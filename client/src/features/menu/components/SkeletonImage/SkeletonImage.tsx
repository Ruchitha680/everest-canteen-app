import { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './SkeletonImage.styles';

interface SkeletonImageProps {
  desaturated?: boolean;
  missing?: boolean;
}

export function SkeletonImage({
  desaturated,
  missing = false,
}: SkeletonImageProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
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
