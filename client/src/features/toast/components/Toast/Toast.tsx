import { AppText as Text } from '../../../../components/AppText/AppText';
import { useEffect, useMemo, useRef } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ToastProps } from '../../types';
import {
  DEFAULT_TOAST_DURATION_MS,
  TOAST_ENTER_DURATION_MS,
  TOAST_EXIT_DURATION_MS,
} from '../../constants';
import { createStyles, getToastPalette } from './Toast.styles';

const ENTER_SLIDE_OFFSET = -28;

export function Toast({
  header,
  message,
  type = 'info',
  duration,
  testID,
  onDismiss,
}: ToastProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () => createStyles(theme, insets.top),
    [theme, insets.top],
  );
  const palette = getToastPalette(theme)[type];
  const progress = useRef(new Animated.Value(0)).current;
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: TOAST_ENTER_DURATION_MS,
      easing: motion.easing.standardDecelerate,
      useNativeDriver: true,
    }).start();

    let exitTimer: ReturnType<typeof setTimeout> | null = null;
    const holdTimer = setTimeout(() => {
      Animated.timing(progress, {
        toValue: 0,
        duration: TOAST_EXIT_DURATION_MS,
        easing: motion.easing.standardAccelerate,
        useNativeDriver: true,
      }).start();
      exitTimer = setTimeout(() => {
        onDismissRef.current?.();
      }, TOAST_EXIT_DURATION_MS);
    }, duration ?? DEFAULT_TOAST_DURATION_MS);

    return () => {
      clearTimeout(holdTimer);
      if (exitTimer) {
        clearTimeout(exitTimer);
      }
      progress.stopAnimation();
    };
  }, [duration, progress, message, header]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [ENTER_SLIDE_OFFSET, 0],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: palette.background,
          opacity: progress,
          transform: [{ translateY }],
        },
      ]}
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.textWrap}>
        <Text
          style={[styles.header, { color: theme.colors.textOnAccent }]}
          numberOfLines={1}
        >
          {header}
        </Text>
        <Text
          style={[styles.message, { color: theme.colors.textOnAccent }]}
          numberOfLines={2}
        >
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}
