import { useCallback, useEffect, useState } from 'react';
import {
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
 */
export function useNotificationPreference(): {
  enabled: boolean;
  setEnabled: (value: boolean) => Promise<void>;
} {
  const [enabled, setEnabledState] = useState(false);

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

  const setEnabled = useCallback(async (value: boolean) => {
    if (value) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        return;
      }
    }
    await setNotificationPreference(value);
  }, []);

  return { enabled, setEnabled };
}
