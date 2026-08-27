import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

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

async function getWebFCMToken(): Promise<string | null> {
  try {
    const { getMessaging, getToken } = await import('firebase/messaging');
    const { getApp, getApps } = await import('firebase/app');
    const app = getApps().length > 0 ? getApp() : undefined;
    if (!app) {
      console.error('[FCM] No Firebase app found');
      return null;
    }
    const messaging = getMessaging(app);
    const vapidKey = process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY;
    if (!vapidKey) {
      console.error('[FCM] EXPO_PUBLIC_FIREBASE_VAPID_KEY is missing');
      return null;
    }
    console.log('[FCM] VAPID key available, registering service worker...');
    const swRegistration = await navigator.serviceWorker.register(
      '/firebase-messaging-sw.js',
    );
    const swState = swRegistration.installing
      ? 'installing'
      : swRegistration.waiting
        ? 'waiting'
        : swRegistration.active
          ? 'active'
          : 'unknown';
    console.log('[FCM] SW state before update:', swState);

    if (swRegistration.waiting || swRegistration.installing) {
      console.log('[FCM] SW not active, forcing skipWaiting...');
      const sw = swRegistration.waiting ?? swRegistration.installing;
      if (sw) {
        sw.addEventListener('statechange', () => {
          console.log('[FCM] SW state changed to:', sw.state);
        });
        sw.postMessage({ type: 'SKIP_WAITING' });
      }
    }

    await swRegistration.update();
    const swStateAfter = swRegistration.installing
      ? 'installing'
      : swRegistration.waiting
        ? 'waiting'
        : swRegistration.active
          ? 'active'
          : 'unknown';
    console.log('[FCM] SW state after update:', swStateAfter);

    if (swRegistration.installing) {
      console.log('[FCM] Service worker installing, waiting...');
      await new Promise<void>((resolve) => {
        swRegistration.installing!.addEventListener('statechange', (e) => {
          console.log(
            '[FCM] Installing SW state:',
            (e.target as ServiceWorker).state,
          );
          if ((e.target as ServiceWorker).state === 'activated') {
            resolve();
          }
        });
      });
    }
    console.log('[FCM] Service worker active:', swRegistration.scope);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: swRegistration,
    });
    console.log(
      '[FCM] getToken result:',
      token ? `${token.substring(0, 20)}...` : 'null',
    );
    return token || null;
  } catch (err) {
    console.error('[FCM] Web token error:', err);
    return null;
  }
}

async function requestWebPermission(): Promise<boolean> {
  if (typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission === 'granted') {
    return true;
  }
  if (Notification.permission === 'denied') {
    return false;
  }
  const result = await Notification.requestPermission();
  return result === 'granted';
}

export function useFCMToken(): void {
  const { getIdToken, isAuthenticated } = useSession();
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    console.log('[FCM] Authenticated, registering token...');
    let cancelled = false;

    async function registerToken(): Promise<void> {
      try {
        console.log('[FCM] registerToken called, platform:', Platform.OS);
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }

        let fcmToken: string | null = null;

        if (Platform.OS === 'web') {
          const granted = await requestWebPermission();
          if (!granted) {
            return;
          }
          fcmToken = await getWebFCMToken();
        } else {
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
          fcmToken = tokenData.data;
        }

        if (!fcmToken || cancelled) {
          return;
        }

        if (tokenRef.current === fcmToken) {
          return;
        }

        await registerFCMToken(fcmToken, idToken);
        tokenRef.current = fcmToken;
        console.log('[FCM] Token registered successfully');
      } catch (err) {
        console.error('[FCM] Registration error:', err);
      }
    }

    registerToken();

    return () => {
      cancelled = true;
    };
  }, [getIdToken, isAuthenticated]);
}
