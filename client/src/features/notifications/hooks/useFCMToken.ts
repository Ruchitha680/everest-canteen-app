import { useEffect, useRef } from 'react';

import { useSession } from '../../auth/context/SessionContext';
import { registerFCMToken } from '../services/fcmTokenService';

interface ExpoNotifications {
  getPermissionsAsync: () => Promise<{ status: string; granted: boolean }>;
  requestPermissionsAsync: () => Promise<{ status: string; granted: boolean }>;
  getDevicePushTokenAsync: () => Promise<{ data: string }>;
}

function getNotifications(): ExpoNotifications | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as ExpoNotifications;
  } catch {
    return null;
  }
}

export function useFCMToken(): void {
  const { getIdToken } = useSession();
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function registerToken(): Promise<void> {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }

        const Notifications = getNotifications();
        if (!Notifications) {
          return;
        }

        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== 'granted') {
          return;
        }

        const tokenData = await Notifications.getDevicePushTokenAsync();
        const fcmToken = tokenData.data;

        if (cancelled) {
          return;
        }

        if (tokenRef.current === fcmToken) {
          return;
        }

        await registerFCMToken(fcmToken, idToken);
        tokenRef.current = fcmToken;
      } catch {
        // Silent fail - notification registration is non-critical
      }
    }

    registerToken();

    return () => {
      cancelled = true;
    };
  }, [getIdToken]);
}
