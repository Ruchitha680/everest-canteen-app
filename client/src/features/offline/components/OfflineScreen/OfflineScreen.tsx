import { useMemo } from 'react';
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

export function OfflineScreen() {
  const theme = useTheme();
  const responsive = useResponsive();
  const { isChecking, retry } = useRetrySession();
  const colorScheme = useActiveColorScheme();
  const styles = useMemo(
    () =>
      createStyles(theme, {
        scale: responsive.scale,
        isCompact: responsive.isCompact,
      }),
    [theme, responsive.scale, responsive.isCompact],
  );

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
              isChecking ? styles.retryButtonDisabled : null,
            ]}
            onPress={() => void retry()}
            disabled={isChecking}
            accessibilityRole="button"
            accessibilityState={{ disabled: isChecking }}
          >
            {isChecking ? (
              <ActivityIndicator color={theme.colors.textOnAccent} />
            ) : (
              <RefreshCw
                size={responsive.scale(18)}
                color={theme.colors.textOnAccent}
                strokeWidth={2.4}
              />
            )}
            <Text style={styles.retryLabel}>
              {isChecking ? strings.offline.checking : strings.offline.tryAgain}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
