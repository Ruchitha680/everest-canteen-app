import { useEffect, useMemo } from 'react';
import { Animated, Image, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import strings from '../../constants/strings.json';
import { useTheme } from '../../theme/ThemeProvider';
import type { Theme } from '../../theme/theme';
import { useResponsive } from '../../utils/responsive';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { AppText as Text } from '../AppText/AppText';
import logoSource from '../../../assets/images/e-canteen-logo.png';
import { createStyles } from './SplashView.styles';

interface SplashViewProps {
  showRestoreError?: boolean;
  onRetryRestore?: () => void;
}

export function SplashView({
  showRestoreError = false,
  onRetryRestore,
}: SplashViewProps) {
  const theme: Theme = useTheme();
  const responsive = useResponsive();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const dotCount = theme.splash.dots.count;
  const dotPulse = theme.splash.dots.pulse;
  const dotPulses = useMemo(
    () => Array.from({ length: dotCount }, () => new Animated.Value(0)),
    [dotCount],
  );

  const styles = useMemo(
    () => createStyles(theme, responsive, insets.bottom),
    [theme, responsive, insets.bottom],
  );

  const dotColors = useMemo(
    () => [
      theme.colors.splashDotDim,
      theme.colors.splashDotMedium,
      theme.colors.splashDotBright,
    ],
    [
      theme.colors.splashDotBright,
      theme.colors.splashDotDim,
      theme.colors.splashDotMedium,
    ],
  );

  useEffect(() => {
    if (reducedMotion) {
      dotPulses.forEach((pulse) => pulse.setValue(0));
      return undefined;
    }
    const animations = dotPulses.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * dotPulse.staggerMs),
          Animated.timing(value, {
            toValue: 1,
            duration: dotPulse.upMs,
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration: dotPulse.downMs,
            useNativeDriver: true,
          }),
          Animated.delay((dotCount - 1 - index) * dotPulse.staggerMs),
        ]),
      ),
    );
    animations.forEach((animation) => animation.start());
    return () => animations.forEach((animation) => animation.stop());
  }, [dotCount, dotPulse, dotPulses, reducedMotion]);

  useEffect(() => {
    const source = Image.resolveAssetSource?.(logoSource);
    if (!source?.uri || typeof Image.prefetch !== 'function') {
      return;
    }
    void Image.prefetch(source.uri).catch(() => undefined);
  }, []);

  return (
    <View style={styles.container}>
      <Text
        style={styles.status}
        role="status"
        accessibilityLiveRegion="polite"
      >
        {strings.splash.loading}
      </Text>

      <View style={styles.content}>
        <View style={styles.logo}>
          <Image
            source={logoSource}
            style={styles.logoImage}
            resizeMode="contain"
            accessible
            accessibilityLabel={strings.splash.logoAccessibilityLabel}
          />
        </View>

        <Text style={styles.title}>{strings.app.name}</Text>

        <Text style={styles.tagline}>{strings.app.tagline}</Text>

        {showRestoreError ? (
          <View style={styles.restoreError}>
            <Text style={styles.restoreTitle}>
              {strings.auth.restoreErrorTitle}
            </Text>

            <Text style={styles.restoreMessage}>
              {strings.auth.restoreErrorMessage}
            </Text>

            {onRetryRestore ? (
              <Pressable
                style={styles.retryButton}
                onPress={onRetryRestore}
                accessibilityRole="button"
              >
                <Text style={styles.retryLabel}>
                  {strings.auth.retryAction}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      <View
        style={styles.dots}
        testID="splash-loading-dots"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        {dotColors.map((color, index) => (
          <Animated.View
            key={index}
            testID="splash-loading-dot"
            style={[
              styles.dot,
              {
                backgroundColor: color,
                opacity: dotPulses[index]!.interpolate({
                  inputRange: [0, 1],
                  outputRange: [dotPulse.minOpacity, dotPulse.maxOpacity],
                }),
                transform: [
                  {
                    scale: dotPulses[index]!.interpolate({
                      inputRange: [0, 1],
                      outputRange: [dotPulse.minScale, dotPulse.maxScale],
                    }),
                  },
                ],
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}
