import { useCallback, useEffect, useState } from 'react';
import { setNotificationsEnabled as persistNotificationsEnabled } from '../services/profileService';
import {
  getNotificationsEnabledSync,
  readNotificationPreference,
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

  return { enabled, setEnabled };
}
