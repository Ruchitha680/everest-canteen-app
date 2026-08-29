import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

import { useSession } from '../../auth/context/SessionContext';
import {
  registerFCMToken,
  rememberPushToken,
} from '../services/fcmTokenService';
import type { NotificationTokenKind } from '../types';

/**
 * Registers the signed-in user's push destination(s) with the backend once
 * they authenticate:
 * - Web browsers request Notification permission (only when the browser has
 *   not decided yet) and store a Firebase Cloud Messaging token (kind 'web').
 *   Those same tokens power the order-notification flow's web delivery. Chrome
 *   rotates the token whenever the service worker registration is replaced, so
 *   this hook also re-registers rotated tokens (onTokenRefresh /
 *   controllerchange) — otherwise pushes silently stop arriving.
 * - Android uses expo-notifications → Expo's push service (kind 'expo').
 *   Expo Go can no longer receive remote pushes (removed SDK 53), and there is
 *   no EAS project id configured, so on Android the runtime simply skips.
 */

async function registerWebSw(): Promise<ServiceWorkerRegistration | null> {
  try {
    const swRegistration = await navigator.serviceWorker.register(
      '/firebase-messaging-sw-v3.js',
    );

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

    if (swRegistration.installing) {
      console.log('[FCM] Service worker installing, waiting...');
      await new Promise<void>((resolve) => {
        swRegistration.installing!.addEventListener('statechange', (e) => {
          if ((e.target as ServiceWorker).state === 'activated') {
            resolve();
          }
        });
      });
    }
    console.log('[FCM] Service worker active:', swRegistration.scope);
    return swRegistration;
  } catch (err) {
    console.error('[FCM] Service worker registration error:', err);
    return null;
  }
}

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

/**
 * Returns the browser's current Firebase Cloud Messaging token without
 * installing the long-lived registration listeners, so the order flow can
 * target a confirmation notification at the exact device placing the order
 * (delivered to the backend as `deviceToken`). getToken() can abort when
 * Chrome races rapid service-worker updates ("AbortError: Registration failed
 * - push service error"); in that case the last known-good cached token is
 * returned so the session can still be registered.
 */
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

    const swRegistration = await registerWebSw();
    if (!swRegistration) {
      return null;
    }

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
    console.error('[FCM] Web token error:', err);
    return readCachedWebToken();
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

/**
 * Handles the full web registration flow: registers the SW, obtains the FCM
 * token, stores it, and keeps it fresh by re-registering rotated tokens
 * (`onTokenRefresh` + `controllerchange`). Returns a cleanup handler.
 */
async function registerWebToken(
  onToken: (token: string, kind: NotificationTokenKind) => Promise<void>,
  isCancelled: () => boolean,
): Promise<() => void> {
  const granted = await requestWebPermission();
  if (!granted) {
    return () => {};
  }

  const { getMessaging, getToken } = await import('firebase/messaging');
  const { getApp, getApps } = await import('firebase/app');
  const app = getApps().length > 0 ? getApp() : undefined;
  if (!app) {
    console.error('[FCM] No Firebase app found');
    return () => {};
  }
  const messaging = getMessaging(app);
  const vapidKey = process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY;
  if (!vapidKey) {
    console.error('[FCM] EXPO_PUBLIC_FIREBASE_VAPID_KEY is missing');
    return () => {};
  }

  const swRegistration = await registerWebSw();
  if (!swRegistration) {
    return () => {};
  }

  const acquire =
    (serviceWorkerRegistration: ServiceWorkerRegistration) =>
    async (): Promise<void> => {
      try {
        const token = await getToken(messaging, {
          vapidKey,
          serviceWorkerRegistration,
        });
        console.log(
          '[FCM] getToken result:',
          token ? `${token.substring(0, 20)}...` : 'null',
        );
        if (token && !isCancelled()) {
          await onToken(token, 'web');
        }
      } catch (err) {
        console.error('[FCM] getToken error:', err);
      }
    };

  const acquireToken = acquire(swRegistration);
  await acquireToken();

  // Chrome rotates the FCM token whenever the service worker registration is
  // replaced. The browser keeps the NEW token; without re-registering it,
  // pushes to the stored (now-stale) token silently never arrive. Listen for
  // the new controller taking over and re-fetch the (rotated) token.
  const onControllerChange = () => {
    if (isCancelled()) {
      return;
    }
    console.log('[FCM] SW controller changed; re-fetching token');
    void acquireToken();
  };
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    onControllerChange,
  );

  return () => {
    navigator.serviceWorker.removeEventListener(
      'controllerchange',
      onControllerChange,
    );
  };
}

const TICKET_CHANNEL_ID = 'tickets';

function isAndroid(): boolean {
  return Platform.OS === 'android';
}

function inExpoGo(): boolean {
  return Constants.executionEnvironment === 'storeClient';
}

function resolveProjectId(): string | undefined {
  return (
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId
  );
}

/**
 * Requests notification permission and returns an Expo push token
 * (`ExponentPushToken[...]`) for a development build, or null when the
 * runtime cannot register (Expo Go, permission denied, no EAS project).
 */
async function getExpoPushToken(): Promise<string | null> {
  if (!isAndroid() || inExpoGo()) {
    return null;
  }
  try {
    const Notifications = await import('expo-notifications');

    let permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted) {
      permissions = await Notifications.requestPermissionsAsync();
    }
    if (!permissions.granted) {
      console.log('[Notification] Notification permission denied on Android');
      return null;
    }

    await Notifications.setNotificationChannelAsync(TICKET_CHANNEL_ID, {
      name: 'Tickets',
      importance: Notifications.AndroidImportance.HIGH,
    });

    const token = await Notifications.getExpoPushTokenAsync({
      projectId: resolveProjectId(),
    });
    return token?.data ?? null;
  } catch (err) {
    console.error('[Notification] Expo push token error:', err);
    return null;
  }
}

export function useFCMToken(): void {
  const { getIdToken, isAuthenticated } = useSession();
  const tokenRef = useRef<string | null>(null);
  const idTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    console.log('[Notification] Session active, registering push token...');
    let cancelled = false;

    async function onToken(
      token: string,
      kind: NotificationTokenKind,
    ): Promise<void> {
      if (tokenRef.current === token || cancelled) {
        return;
      }
      const idToken = idTokenRef.current ?? (await getIdToken());
      if (!idToken) {
        return;
      }
      idTokenRef.current = idToken;
      await registerFCMToken(token, kind, idToken);
      tokenRef.current = token;
      rememberPushToken(token, kind);
      console.log(`[Notification] Registered ${kind} token successfully`);
    }

    let cleanup: (() => void) | null = null;

    if (Platform.OS === 'web') {
      registerWebToken(
        (token, kind) => onToken(token, kind),
        () => cancelled,
      )
        .then((dispose) => {
          cleanup = dispose;
        })
        .catch((err) => {
          console.error('[Notification] Web token registration error:', err);
        });
    } else if (isAndroid()) {
      // Expo push tokens come from expo-notifications in a dev build; Expo Go
      // reports no token (remote push removed there in SDK 53).
      getExpoPushToken()
        .then((token) => {
          if (token && !cancelled) {
            return onToken(token, 'expo');
          }
        })
        .catch((err) => {
          console.error(
            '[Notification] Android token registration error:',
            err,
          );
        });
    }

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [getIdToken, isAuthenticated]);
}
