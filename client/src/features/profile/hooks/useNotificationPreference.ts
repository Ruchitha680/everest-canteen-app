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

/**
 * React binding to the user's notification toggle preference.
 * - `enabled` is the stored toggle (falling back to device permission on first
 *   read) so the displayed status always matches the actual setting.
 * - `setEnabled(true)` requests the OS/browser permission before persisting,
 *   so an ON toggle implies notifications will really be delivered. A denied
 *   prompt leaves the preference OFF.
 * - The preference is also persisted server-side so the backend stops sending
 *   to the user when disabled — gating delivery in every app state, not just
 *   the foreground.
 */
export function useNotificationPreference(
  getIdToken: () => Promise<string | null>,
): {
  enabled: boolean;
  setEnabled: (value: boolean) => Promise<void>;
} {
  // Start from the in-memory preference so remounting never flips the toggle.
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
        // On mobile browsers the prompt is only honored from this user gesture
        // (a tap). Register the browser's FCM token now so a granted permission
        // actually delivers pushes instead of waiting for a hook re-register.
        if (Platform.OS === 'web') {
          await enableWebNotifications(getIdToken).catch(() => undefined);
        }
      }
      // Local first so the UI updates instantly, then mirror to the server.
      await setNotificationPreference(value);
      const idToken = await getIdToken().catch(() => null);
      if (idToken) {
        // Best-effort: server gating is important but must not block the UI.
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
