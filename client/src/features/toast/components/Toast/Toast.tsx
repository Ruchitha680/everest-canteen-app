import { AppText as Text } from '../../../../components/AppText/AppText';
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  CircleX,
  Info,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react-native';

import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ToastIcon, ToastProps } from '../../types';
import {
  DEFAULT_TOAST_DURATION_MS,
  TOAST_ENTER_DURATION_MS,
  TOAST_EXIT_DURATION_MS,
} from '../../constants';
import { createStyles, getToastMetrics, getToastPalette } from './Toast.styles';

const ENTER_SLIDE_OFFSET = -28;
const TOAST_ICONS: Record<ToastIcon, typeof Check> = {
  success: Check,
  error: CircleX,
  info: Info,
  warning: TriangleAlert,
  delete: Trash2,
} as const;

export function Toast({
  header,
  message,
  type = 'info',
  icon,
  duration,
  testID,
  onDismiss,
}: ToastProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width: viewportWidth, height: viewportHeight } =
    useWindowDimensions();
  const metrics = useMemo(
    () => getToastMetrics(theme, viewportWidth, viewportHeight),
    [theme, viewportWidth, viewportHeight],
  );
  const styles = useMemo(
    () => createStyles(theme, insets.top, metrics),
    [theme, insets.top, metrics],
  );
  const toastPalette = getToastPalette(theme);
  const palette = toastPalette.variants[type];
  const StatusIcon = TOAST_ICONS[icon ?? type];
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
          backgroundColor: toastPalette.surface,
          borderLeftColor: palette.accent,
          opacity: progress,
          transform: [{ translateY }],
        },
      ]}
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <View
        style={[styles.iconWrap, { backgroundColor: palette.iconBackground }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <StatusIcon
          color={palette.iconColor}
          size={metrics.iconGlyphSize}
          strokeWidth={1.8}
        />
      </View>
      <View style={styles.textWrap}>
        <Text
          style={[styles.header, { color: toastPalette.text }]}
          numberOfLines={2}
        >
          {header}
        </Text>
        <Text style={[styles.message, { color: toastPalette.message }]}>
          {message}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.common.dismiss}
        onPress={() => onDismissRef.current?.()}
        style={styles.dismissButton}
        hitSlop={8}
        testID={testID ? `${testID}-dismiss` : undefined}
      >
        <X
          color={theme.colors.muted}
          size={metrics.dismissGlyphSize}
          strokeWidth={2}
        />
      </Pressable>
    </Animated.View>
  );
}
