import { AppText as Text } from '../../../../components/AppText/AppText';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import strings from '../../../../constants/strings.json';
import {
  useActiveColorScheme,
  useTheme,
} from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './OfflineScreen.styles';
import { useRetrySession } from '../../hooks/useRetrySession';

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
          <Feather
            name="wifi-off"
            size={theme.dimensions.offlineIconSize}
            color={theme.colors.textSecondary}
          />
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
              <Feather
                name="refresh-cw"
                size={theme.dimensions.offlineRetryIconSize}
                color={theme.colors.textOnAccent}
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
