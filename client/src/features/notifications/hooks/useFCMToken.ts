import type { FirebaseApp } from 'firebase/app';
import { useEffect, useRef } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';

import { useSession } from '../../auth/context/SessionContext';
import { updateSessionFcmToken } from '../../auth/services/sessionService';
import { hasNativeFirebaseMessaging } from '../../../services/firebase/firebase';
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
 * - Android uses the native Firebase Cloud Messaging SDK
 *   (@react-native-firebase/messaging) and stores the token under the same
 *   kind 'web', so both platforms fan out over FCM only. Spec 013 removed the
 *   Expo push service from the order path entirely — Expo Go is unsupported.
 */

async function registerWebSw(): Promise<ServiceWorkerRegistration | null> {
  try {
    const swRegistration = await navigator.serviceWorker.register(
      '/firebase-messaging-sw-v3.js',
    );

    if (swRegistration.waiting || swRegistration.installing) {
      // Force the waiting worker to activate so the newest handler is used.
      const sw = swRegistration.waiting ?? swRegistration.installing;
      if (sw) {
        sw.postMessage({ type: 'SKIP_WAITING' });
      }
    }

    await swRegistration.update();

    if (swRegistration.installing) {
      await new Promise<void>((resolve) => {
        const sw = swRegistration.installing!;
        sw.addEventListener('statechange', (e) => {
          const state = (e.target as ServiceWorker).state;
          if (state === 'activated' || state === 'redundant') {
            resolve();
          }
        });
      });
    }

    return swRegistration;
  } catch {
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
 * Reads an FCM token for the given service-worker registration, caching the
 * result for the order-flow read. Shared by getWebFCMToken() (one-shot reads)
 * and registerWebToken() (initial fetch + controllerchange rotations). Errors
 * propagate to the caller so each path applies its own retry/cache fallback.
 */
async function readWebFCMToken(
  app: FirebaseApp,
  vapidKey: string,
  serviceWorkerRegistration: ServiceWorkerRegistration,
): Promise<string | null> {
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return null;
  }
  const { getMessaging, getToken } = await import('firebase/messaging');
  const token = await getToken(getMessaging(app), {
    vapidKey,
    serviceWorkerRegistration,
  });
  if (token) {
    writeCachedWebToken(token);
  }
  return token || null;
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
  if (Platform.OS !== 'web') {
    return null;
  }
  try {
    const { getApp, getApps } = await import('firebase/app');

    const app = getApps().length > 0 ? getApp() : undefined;

    if (!app) {
      return null;
    }

    const vapidKey = process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY;

    if (!vapidKey) {
      return null;
    }

    const swRegistration = await registerWebSw();
    if (!swRegistration) {
      return null;
    }

    return readWebFCMToken(app, vapidKey, swRegistration);
  } catch {
    // getToken() can abort when Chrome races concurrent registrations
    // across rapid tab reloads with:
    // "AbortError: Registration failed - push service error".
    //
    // Fall back to the last known-good token so this session can still
    // be registered and continue receiving notifications.
    return readCachedWebToken();
  }
}

/**
 * Returns this platform's current FCM token without installing the long-lived
 * registration listeners. Bridges web and Android:
 * - web: browser FCM token (see getWebFCMToken).
 * - android: native Firebase Cloud Messaging token via @react-native-firebase.
 * Used so a login/order request can carry the device token the server needs to
 * store as the active session token and target notifications only at this
 * device. Returns null when FCM is unavailable or the read fails.
 */
export async function getDeviceFCMToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return getWebFCMToken();
  }
  if (Platform.OS !== 'android' || !hasNativeFirebaseMessaging()) {
    return null;
  }
  try {
    const { getMessaging } = await import('@react-native-firebase/messaging');
    const token = await getMessaging().getToken();
    return token || null;
  } catch {
    return null;
  }
}

/**
 * Requests the browser Notification permission (web only). Returns true when
 * the user has granted permission, false when denied or the prompt is
 * dismissed. On mobile browsers the prompt is only honored from a user gesture
 * (a tap), so while the default hook path requests it on mount, this is also
 * exported so the app can re-request it from a gesture and then register the
 * FCM token (see enableWebNotifications).
 */
export async function requestWebNotificationPermission(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return false;
  }
  if (typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission === 'granted') {
    return true;
  }
  if (Notification.permission === 'denied') {
    return false;
  }
  try {
    const result = await Notification.requestPermission();
    return result === 'granted';
  } catch {
    return false;
  }
}

async function requestWebPermission(): Promise<boolean> {
  return requestWebNotificationPermission();
}

/**
 * Registers the SW, obtains the FCM token, and stores it — the core web
 * registration that both the on-mount hook and the user-gesture "enable" path
 * reuse. Assumes permission has already been granted. Returns a cleanup handler
 * that removes the rotation listener.
 */
async function registerWebTokenCore(
  onToken: (token: string, kind: NotificationTokenKind) => Promise<void>,
  isCancelled: () => boolean,
): Promise<() => void> {
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return () => {};
  }

  const { getApp, getApps } = await import('firebase/app');
  const app = getApps().length > 0 ? getApp() : undefined;
  if (!app) {
    return () => {};
  }
  const vapidKey = process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY;
  if (!vapidKey) {
    return () => {};
  }

  const swRegistration = await registerWebSw();
  if (!swRegistration) {
    return () => {};
  }

  let active = true;
  const acquire = async (): Promise<void> => {
    try {
      const token = await readWebFCMToken(app, vapidKey, swRegistration);
      if (token && !isCancelled() && active) {
        await onToken(token, 'web');
      }
    } catch {
      // Transient getToken() failures (e.g. Chrome abort racing a fresh
      // service worker) are retried via the controllerchange listener.
    }
  };

  await acquire();

  // Chrome rotates the FCM token whenever the service worker registration is
  // replaced. The browser keeps the NEW token; without re-registering it,
  // pushes to the stored (now-stale) token silently never arrive. Listen for
  // the new controller taking over and re-fetch the (rotated) token.
  const onControllerChange = () => {
    if (!isCancelled() && active) {
      void acquire();
    }
  };
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    onControllerChange,
  );

  return () => {
    active = false;
    navigator.serviceWorker.removeEventListener(
      'controllerchange',
      onControllerChange,
    );
  };
}

/**
 * The on-mount web registration path: requests permission (only when the
 * browser has not decided yet) and, when granted, registers the token. On some
 * mobile browsers the prompt is only honored from a user gesture, so a mount
 * request may be dismissed silently; the hook's permissionchange listener then
 * re-runs registration via registerWebTokenCore once the user enables it.
 */
async function registerWebToken(
  onToken: (token: string, kind: NotificationTokenKind) => Promise<void>,
  isCancelled: () => boolean,
): Promise<() => void> {
  const granted = await requestWebPermission();
  if (!granted) {
    return () => {};
  }
  return registerWebTokenCore(onToken, isCancelled);
}

/**
 * Requests the notification permission on Android (POST_NOTIFICATIONS on
 * Android 13+). The OS only shows the dialog while the verdict is
 * NOT_DETERMINED, so calling this from the root layout at app startup shows
 * the prompt on the first open and is a no-op on every later launch between
 * opens. React Native core is used instead of the deprecated iOS-only
 * `@react-native-firebase/messaging` requestPermission, which on Android just
 * resolves AUTHORIZED without ever prompting. The permission is independent of
 * the native Firebase SDK, so no FCM guard gates the request. FCM tokens
 * themselves can still be obtained without the permission, so a denial must
 * never block registration or spam the console. Never throws; returns the
 * outcome so callers can react to (or reason about) a permanent denial.
 */
export async function requestDeviceNotificationPermission(): Promise<
  'granted' | 'denied' | 'never_ask_again' | null
> {
  if (Platform.OS !== 'android') {
    return null;
  }
  try {
    return await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
  } catch {
    return null;
  }
}

/**
 * Handles the Android registration flow with the native FCM SDK: obtains a
 * Firebase token, registers it under kind 'web' (shared with browsers), and
 * re-registers rotated tokens. Returns a cleanup handler that removes the
 * token-refresh listener. The POST_NOTIFICATIONS prompt is owned by
 * requestDeviceNotificationPermission() at app startup, not this hook.
 */
async function registerAndroidToken(
  onToken: (token: string, kind: NotificationTokenKind) => Promise<void>,
  isCancelled: () => boolean,
): Promise<() => void> {
  if (!hasNativeFirebaseMessaging()) {
    return () => {};
  }
  const { getMessaging } = await import('@react-native-firebase/messaging');
  const messaging = getMessaging();

  const acquire = async (): Promise<void> => {
    try {
      const token = await messaging.getToken();
      if (token && !isCancelled()) {
        await onToken(token, 'web');
      }
    } catch {
      // Best-effort: a token read failure at this moment is non-fatal and
      // the refresh listener will retry whenever Firebase issues a token.
    }
  };

  await acquire();

  const unsubscribe = messaging.onTokenRefresh(() => {
    if (!isCancelled()) {
      void acquire();
    }
  });

  return () => {
    unsubscribe();
  };
}

/**
 * Registers a push token with the backend and links it to the active session.
 * Shared by the hook's onmount flow and the user-gesture enable path so a
 * granted permission always results in an actually-registered token.
 */
async function registerTokenWithBackend(
  token: string,
  kind: NotificationTokenKind,
  idToken: string,
): Promise<void> {
  await registerFCMToken(token, kind, idToken);
  rememberPushToken(token, kind);
  // Link the FCM token to the active session so the server can filter
  // notifications to only this device. Best-effort: failure is non-fatal.
  await updateSessionFcmToken(token).catch(() => undefined);
}

export function useFCMToken(): void {
  const { getIdToken, isAuthenticated } = useSession();
  const tokenRef = useRef<string | null>(null);
  const idTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      idTokenRef.current = null;
      tokenRef.current = null;
      return;
    }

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
      await registerTokenWithBackend(token, kind, idToken);
      tokenRef.current = token;
    }

    let cleanup: (() => void) | null = null;

    const register =
      Platform.OS === 'web' ? registerWebToken : registerAndroidToken;

    register(
      (token, kind) => onToken(token, kind),
      () => cancelled,
    )
      .then((dispose) => {
        cleanup = dispose;
      })
      .catch(() => undefined);

    // On mobile browsers the permission prompt is only honored from a user
    // gesture, so the on-mount request may be dismissed without ever granting.
    // When the user later enables notifications (the Profile toggle requests
    // permission from a tap), the permission transitions to 'granted'; re-run
    // web registration then so their token reaches the backend. On browsers
    // without a notifications permission query (Safari) this is a no-op: the
    // Profile toggle's enable path registers directly instead.
    let permissionCleanup: (() => void) | null = null;
    const onPermissionChange = () => {
      if (
        cancelled ||
        typeof Notification === 'undefined' ||
        Notification.permission !== 'granted'
      ) {
        return;
      }
      const reRegister = registerWebTokenCore(
        (token, kind) => onToken(token, kind),
        () => cancelled,
      );
      reRegister
        .then((dispose) => {
          if (cancelled) {
            dispose();
            return;
          }
          cleanup?.();
          cleanup = dispose;
        })
        .catch(() => undefined);
    };

    if (
      Platform.OS === 'web' &&
      typeof navigator !== 'undefined' &&
      navigator.permissions &&
      typeof navigator.permissions.query === 'function'
    ) {
      navigator.permissions
        .query({ name: 'notifications' })
        .then((status) => {
          if (cancelled) {
            return;
          }
          status.addEventListener('change', onPermissionChange);
          permissionCleanup = () =>
            status.removeEventListener('change', onPermissionChange);
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
      permissionCleanup?.();
      cleanup?.();
    };
  }, [getIdToken, isAuthenticated]);
}

/**
 * User-gesture entrypoint (web Profile "Enable notifications" toggle): requests
 * browser permission from the tap (the only context mobile browsers honor) and,
 * when granted, registers the FCM token against the signed-in user — reusing
 * the same core registration flow as the on-mount hook. Returns the resulting
 * grant state so the UI can reflect it. On non-web platforms this is a no-op
 * (Android permission + registration are handled by the native flow).
 */
export async function enableWebNotifications(
  getIdToken: () => Promise<string | null>,
): Promise<boolean> {
  if (
    Platform.OS !== 'web' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return false;
  }
  const granted = await requestWebNotificationPermission();
  if (!granted) {
    return false;
  }
  const idToken = await getIdToken().catch(() => null);
  if (!idToken) {
    return false;
  }
  // One-shot registration: the long-lived controllerchange rotation listener
  // is owned by useFCMToken(), so a rotation after this call is still handled.
  await registerWebTokenCore(
    (token, kind) => registerTokenWithBackend(token, kind, idToken),
    () => false,
  ).catch(() => undefined);
  return true;
}
