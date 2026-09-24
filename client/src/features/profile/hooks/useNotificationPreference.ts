import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { enableWebNotifications } from '../../notifications/hooks/useFCMToken';
import { setNotificationsEnabled as persistNotificationsEnabled } from '../services/profileService';
import {
  getNotificationsEnabledSync,
  readNotificationPreference,
  readNotificationsEnabled,
  refreshNotificationPreference,
  requestNotificationPermission,
  setNotificationPreference,
  subscribeNotificationsEnabled,
} from '../services/notificationPreference';

export function useNotificationPreference(
  getIdToken: () => Promise<string | null>,
): {
  enabled: boolean;
  setEnabled: (value: boolean) => Promise<void>;
} {
  const [enabled, setEnabledState] = useState(getNotificationsEnabledSync);
  const resampleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleResample = useCallback(() => {
    if (resampleTimer.current !== null) {
      clearTimeout(resampleTimer.current);
    }
    resampleTimer.current = setTimeout(() => {
      resampleTimer.current = null;
      void refreshNotificationPreference();
    }, 300);
  }, []);

  useEffect(() => {
    let active = true;
    void readNotificationPreference().then((value) => {
      if (active) {
        setEnabledState(value);
      }
    });
    const unsubscribe = subscribeNotificationsEnabled((value) => {
      setEnabledState(value);
      if (Platform.OS === 'android' && value) {
        void getIdToken()
          .then((idToken) => {
            if (idToken) {
              return persistNotificationsEnabled(true, idToken);
            }
          })
          .catch(() => undefined);
      }
    });
    let appStateSubscription: { remove: () => void } | null = null;
    if (Platform.OS !== 'web') {
      appStateSubscription = AppState.addEventListener('change', () => {
        void refreshNotificationPreference();
        scheduleResample();
      });
    }
    return () => {
      active = false;
      unsubscribe();
      appStateSubscription?.remove();
      if (resampleTimer.current !== null) {
        clearTimeout(resampleTimer.current);
        resampleTimer.current = null;
      }
    };
  }, [getIdToken, scheduleResample]);

  const setEnabled = useCallback(
    async (value: boolean) => {
      if (value) {
        const granted = await requestNotificationPermission();
        if (!granted) {
          return;
        }
        if (Platform.OS === 'web') {
          await enableWebNotifications(getIdToken).catch(() => undefined);
        }
      }
      await setNotificationPreference(value);
      const idToken = await getIdToken().catch(() => null);
      if (idToken) {
        await persistNotificationsEnabled(value, idToken).catch(
          () => undefined,
        );
      }
      if (Platform.OS === 'android' && !value) {
        Linking.openSettings().catch(() => undefined);
      }
    },
    [getIdToken],
  );

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    let inFlight = false;
    const syncWithBrowserPermission = async () => {
      if (document.visibilityState === 'hidden' || inFlight) {
        return;
      }
      inFlight = true;
      try {
        const permission = await readNotificationsEnabled();
        if (permission !== getNotificationsEnabledSync()) {
          await setEnabled(permission);
        }
      } finally {
        inFlight = false;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncWithBrowserPermission();
      }
    };
    const onFocus = () => {
      void syncWithBrowserPermission();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
    };
  }, [setEnabled]);

  return { enabled, setEnabled };
}
