import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { useSession } from '../../features/auth/context/SessionContext';
import { consumeNotificationSettingsTrip } from '../../features/profile/services/notificationPreference';
import { SplashView } from './SplashView';

export const SPLASH_MIN_VISIBLE_MS = 2000;

export function SplashScreen() {
  const router = useRouter();
  const { isLoading, isAuthenticated, role, user, retryRestore } = useSession();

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
    <SplashView
      showRestoreError={restoreFailed}
      onRetryRestore={retryRestore}
    />
  );
}
