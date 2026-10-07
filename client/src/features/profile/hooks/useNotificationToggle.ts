import { useCallback, useState } from 'react';
import { Platform } from 'react-native';

import { readNotificationsEnabled } from '../services/notificationPreference';
import { useNotificationPreference } from './useNotificationPreference';

export type NotificationPopup = 'enable' | 'disable';

interface UseNotificationToggleResult {
  enabled: boolean;
  popup: NotificationPopup | null;
  toggle: (value: boolean) => Promise<void>;
  dismissPopup: () => void;
}

export function useNotificationToggle(
  getIdToken: () => Promise<string | null>,
): UseNotificationToggleResult {
  const { enabled, setEnabled } = useNotificationPreference(getIdToken);
  const [popup, setPopup] = useState<NotificationPopup | null>(null);

  const toggle = useCallback(
    async (value: boolean) => {
      if (Platform.OS === 'web') {
        const browserAllows = await readNotificationsEnabled().catch(
          () => false,
        );

        if (!value && browserAllows) {
          setPopup('disable');
          return;
        }

        if (value && !browserAllows) {
          setPopup('enable');
          return;
        }
      }

      await setEnabled(value);
    },
    [setEnabled],
  );

  const dismissPopup = useCallback(() => {
    setPopup(null);
  }, []);

  return { enabled, popup, toggle, dismissPopup };
}
