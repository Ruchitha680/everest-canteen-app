import { AppText as Text } from '../AppText/AppText';
import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import strings from '../../constants/strings.json';
import { useSession } from '../../features/auth/context/SessionContext';
import { consumeNotificationSettingsTrip } from '../../features/profile/services/notificationPreference';
import { useTheme } from '../../theme/ThemeProvider';
import type { Theme } from '../../theme/theme';
import logoSource from '../../../assets/images/e-canteen-logo.png';
import { createStyles } from './SplashScreen.styles';

export const SPLASH_MIN_VISIBLE_MS = 2000;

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
  const [
    returningFromNotificationSettings,
    setReturningFromNotificationSettings,
  ] = useState(false);
  const [destinationResolved, setDestinationResolved] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setMinimumVisibleReached(true),
      SPLASH_MIN_VISIBLE_MS,
    );

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    void consumeNotificationSettingsTrip()
      .then((pending) => {
        if (!active) {
          return;
        }
        setReturningFromNotificationSettings(pending);
        setDestinationResolved(true);
      })
      .catch(() => {
        if (active) {
          setDestinationResolved(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (
      isLoading ||
      restoreFailed ||
      !minimumVisibleReached ||
      !destinationResolved
    ) {
      return;
    }
    if (!isAuthenticated || !role) {
      router.replace('/sign-in');
      return;
    }
    router.replace(
      returningFromNotificationSettings
        ? `/profile?role=${role}`
        : `/menu?role=${role}`,
    );
  }, [
    isLoading,
    isAuthenticated,
    role,
    restoreFailed,
    minimumVisibleReached,
    destinationResolved,
    returningFromNotificationSettings,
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
