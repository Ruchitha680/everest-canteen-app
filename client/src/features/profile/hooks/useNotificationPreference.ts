import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { enableWebNotifications } from '../../notifications/hooks/useFCMToken';
import { setNotificationsEnabled as persistNotificationsEnabled } from '../services/profileService';
import {
  getNotificationsEnabledSync,
  readNotificationPreference,
  readNotificationsEnabled,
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

  useEffect(() => {
    let active = true;
    void readNotificationPreference().then((value) => {
      if (active) {
        setEnabledState(value);
      }
    });
    const unsubscribe = subscribeNotificationsEnabled((value) => {
      setEnabledState(value);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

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
