import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import strings from '../../constants/strings.json';
import { useSession } from '../../features/auth/context/SessionContext';
import { useTheme } from '../../theme/ThemeProvider';
import type { Theme } from '../../theme/theme';
import logoSource from '../../../assets/images/e-canteen-logo.png';
import { createStyles } from './SplashScreen.styles';

/**
 * Startup surface (spec 010): renders brand visuals while the session is
 * being restored, then hands off exactly once — to the member's role home
 * when authenticated, otherwise to Sign-In. If a valid session exists but
 * the role could not be loaded, shows an error with Retry instead of
 * granting access to role-dependent screens (FR-014).
 *
 * The branded splash is always visible for at least SPLASH_MIN_VISIBLE_MS so
 * a fast session restore can't make it blink past unseen; if the restore
 * takes longer, the splash stays until it resolves (never less than the
 * minimum, never cut off mid-restore).
 */
export const SPLASH_MIN_VISIBLE_MS = 1500;

export function SplashScreen() {
  const theme: Theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isLoading, isAuthenticated, role, user, retryRestore } = useSession();
  const styles = useMemo(
    () => createStyles(theme, insets.top),
    [theme, insets.top],
  );
  const restoreFailed = !isLoading && user !== null && role === null;

  const [minimumVisibleReached, setMinimumVisibleReached] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setMinimumVisibleReached(true),
      SPLASH_MIN_VISIBLE_MS,
    );
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isLoading || restoreFailed || !minimumVisibleReached) {
      return;
    }
    router.replace(isAuthenticated && role ? `/menu?role=${role}` : '/sign-in');
  }, [
    isLoading,
    isAuthenticated,
    role,
    restoreFailed,
    minimumVisibleReached,
    router,
  ]);

  return (
    <View style={styles.container}>
      <Image source={logoSource} style={styles.logo} resizeMode="contain" />
      <Text style={styles.title}>{strings.app.name}</Text>
      <Text style={styles.tagline}>{strings.app.tagline}</Text>
      {restoreFailed ? (
        <View style={styles.restoreError}>
          <Text style={styles.restoreTitle}>
            {strings.auth.restoreErrorTitle}
          </Text>
          <Text style={styles.restoreMessage}>
            {strings.auth.restoreErrorMessage}
          </Text>
          <Pressable
            style={styles.retryButton}
            onPress={retryRestore}
            accessibilityRole="button"
          >
            <Text style={styles.retryLabel}>{strings.auth.retryAction}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
