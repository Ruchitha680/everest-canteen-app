import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { RefreshCw, WifiOff } from 'lucide-react-native';
import { StatusBar } from 'expo-status-bar';
import strings from '../../../../constants/strings.json';
import {
  useActiveColorScheme,
  useTheme,
} from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './OfflineScreen.styles';
import { useRetrySession } from '../../hooks/useRetrySession';

/**
 * Minimum time the checking loader stays visible after a Try Again tap so a
 * connectivity check that resolves almost instantly still gives clear
 * feedback instead of a sub-frame loader flash.
 */
const MIN_RETRY_FEEDBACK_MS = 250;

export function OfflineScreen() {
  const theme = useTheme();
  const responsive = useResponsive();
  const { isChecking, retry } = useRetrySession();
  const colorScheme = useActiveColorScheme();
  const [showFeedback, setShowFeedback] = useState(false);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const styles = useMemo(
    () =>
      createStyles(theme, {
        scale: responsive.scale,
        isCompact: responsive.isCompact,
      }),
    [theme, responsive.scale, responsive.isCompact],
  );

  useEffect(
    () => () => {
      if (feedbackTimer.current) {
        clearTimeout(feedbackTimer.current);
      }
    },
    [],
  );

  const handleRetry = useCallback(() => {
    if (feedbackTimer.current) {
      return;
    }
    const startedAt = Date.now();
    setShowFeedback(true);
    feedbackTimer.current = setTimeout(() => {
      setShowFeedback(false);
      feedbackTimer.current = null;
    }, MIN_RETRY_FEEDBACK_MS);
    void retry().finally(() => {
      if (Date.now() - startedAt >= MIN_RETRY_FEEDBACK_MS) {
        setShowFeedback(false);
      }
    });
  }, [retry]);

  const checking = isChecking || showFeedback;

  return (
    <View style={styles.container} testID="offline-screen">
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.content} testID="offline-content">
        <View
          style={styles.iconBadge}
          testID="offline-icon-badge"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <WifiOff size={responsive.scale(48)} color={theme.colors.onSplash} />
        </View>
        <Text role="heading" style={styles.title}>
          {strings.offline.title}
        </Text>
        <Text style={styles.message}>{strings.offline.message}</Text>
        <View style={styles.buttonWrap}>
          <Pressable
            testID="offline-try-again"
            style={[
              styles.retryButton,
              checking ? styles.retryButtonDisabled : null,
            ]}
            onPress={handleRetry}
            disabled={checking}
            accessibilityRole="button"
            accessibilityState={{ disabled: checking }}
          >
            {checking ? (
              <ActivityIndicator color={theme.colors.textOnAccent} />
            ) : (
              <RefreshCw
                size={responsive.scale(18)}
                color={theme.colors.textOnAccent}
                strokeWidth={2.4}
              />
            )}
            <Text style={styles.retryLabel}>
              {checking ? strings.offline.checking : strings.offline.tryAgain}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
