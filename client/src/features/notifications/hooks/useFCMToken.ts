import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useSession } from '../../auth/context/SessionContext';
import { registerFCMToken } from '../services/fcmTokenService';
import {
  getNativeDeviceToken,
  onNativeTokenRefresh,
} from '../services/nativeMessaging';

const WEB_TOKEN_CACHE_KEY = 'everest-canteen/fcm/web-token';

function readCachedWebToken(): string | null {
  try {
    return (
      (typeof localStorage !== 'undefined'
        ? localStorage.getItem(WEB_TOKEN_CACHE_KEY)
        : null) || null
    );
  } catch {
    return null;
  }
}

function writeCachedWebToken(token: string | null): void {
  try {
    if (typeof localStorage === 'undefined') {
      return;
    }

    if (token) {
      localStorage.setItem(WEB_TOKEN_CACHE_KEY, token);
    } else {
      localStorage.removeItem(WEB_TOKEN_CACHE_KEY);
    }
  } catch {
    // localStorage unavailable (private mode / blocked) — non-fatal.
  }
}

export async function getWebFCMToken(): Promise<string | null> {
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

    if (token) {
      writeCachedWebToken(token);
    }

    return token || null;
  } catch (err) {
    // getToken() can abort when Chrome races concurrent registrations
    // across rapid tab reloads with:
    // "AbortError: Registration failed - push service error".
    //
    // Fall back to the last known-good token so this session can still
    // be registered and continue receiving notifications.
    console.error('[FCM] Web token error:', err);

    const cached = readCachedWebToken();

    return cached;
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

async function registerCurrentToken(
  onToken: (token: string) => Promise<void>,
  isCancelled: () => boolean,
): Promise<void> {
  let fcmToken: string | null = null;

  if (Platform.OS === 'web') {
    const granted = await requestWebPermission();

    if (!granted) {
      return;
    }

    fcmToken = await getWebFCMToken();
  } else {
    // Android uses the native FCM SDK (@react-native-firebase/messaging).
    // It returns null when the native module is unavailable (e.g. Expo Go).
    fcmToken = await getNativeDeviceToken();
  }

  if (!fcmToken || isCancelled()) {
    return;
  }

  await onToken(fcmToken);
}

export function useFCMToken(): void {
  const { getIdToken, isAuthenticated } = useSession();

  const tokenRef = useRef<string | null>(null);
  const idTokenRef = useRef<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    // Guard against duplicate registration. React can re-run this effect
    // when getIdToken/isAuthenticated changes, which can otherwise spawn
    // concurrent getToken() calls. Chrome may reject the extra call with
    // "AbortError: Registration failed - push service error".
    //
    // The existing token is already registered through onToken, so skip
    // duplicate registration.
    if (startedRef.current) {
      return;
    }

    startedRef.current = true;

    console.log('[FCM] Authenticated, registering token...');

    let cancelled = false;

    async function onToken(token: string): Promise<void> {
      if (tokenRef.current === token || cancelled) {
        return;
      }

      const idToken = idTokenRef.current ?? (await getIdToken());

      if (!idToken) {
        return;
      }

      idTokenRef.current = idToken;

      await registerFCMToken(token, idToken);

      tokenRef.current = token;

      console.log('[FCM] Token registered successfully');
    }

    // Register the current initial token for this platform.
    registerCurrentToken(
      (token) => onToken(token),
      () => cancelled,
    ).catch((err) => {
      console.error('[FCM] Registration error:', err);
    });

    // On Android, FCM rotates tokens periodically; re-register fresh ones.
    const unsubscribeTokenRefresh =
      Platform.OS === 'web'
        ? () => {}
        : onNativeTokenRefresh((token) => {
            onToken(token).catch((err) => {
              console.error('[FCM] Token refresh registration error:', err);
            });
          });

    return () => {
      cancelled = true;
      unsubscribeTokenRefresh();
    };
  }, [getIdToken, isAuthenticated]);
}
