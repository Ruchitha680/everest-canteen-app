import type { FirebaseApp } from 'firebase/app';
import { useEffect, useRef } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';

import { useSession } from '../../auth/context/SessionContext';
import { updateSessionFcmToken } from '../../auth/services/sessionService';
import { hasNativeFirebaseMessaging } from '../../../services/firebase/firebase';
import { logger } from '../../../utils/logger';
import {
  registerFCMToken,
  rememberPushToken,
} from '../services/fcmTokenService';
import type { NotificationTokenKind } from '../types';

async function registerWebSw(): Promise<ServiceWorkerRegistration | null> {
  try {
    const swRegistration = await navigator.serviceWorker.register(
      '/firebase-messaging-sw-v3.js',
    );

    if (swRegistration.waiting || swRegistration.installing) {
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

let warnedWebTokenAcquireFailed = false;
let warnedNativeTokenAcquireFailed = false;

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
  } catch (error) {
    logger.warn(
      `Web FCM token cache write failed for "${WEB_TOKEN_CACHE_KEY}"`,
      error,
    );
  }
}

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
    return readCachedWebToken();
  }
}

export async function getDeviceFCMToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return getWebFCMToken();
  }
  if (Platform.OS !== 'android' || !hasNativeFirebaseMessaging()) {
    return null;
  }
  if (!(await shouldRegisterDeviceToken())) {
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

async function shouldRegisterDeviceToken(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  try {
    const {
      isDeviceTokenRegistrationAllowed,
      readDeviceNotificationStatus,
      readNotificationChoice,
    } = await import('../../profile/services/notificationPreference');
    return isDeviceTokenRegistrationAllowed(
      await readNotificationChoice(),
      await readDeviceNotificationStatus(),
    );
  } catch {
    return true;
  }
}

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
    } catch (error) {
      if (!warnedWebTokenAcquireFailed) {
        warnedWebTokenAcquireFailed = true;
        logger.warn(
          'Web FCM token acquisition failed: push notifications stay off ' +
            'until the next token refresh.',
          error,
        );
      }
    }
  };

  await acquire();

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

type DevicePermissionRequestResult =
  'granted' | 'denied' | 'never_ask_again' | null;

let pendingDevicePermissionRequest: Promise<DevicePermissionRequestResult> | null =
  null;

export async function requestDeviceNotificationPermission(): Promise<DevicePermissionRequestResult> {
  if (Platform.OS !== 'android') {
    return null;
  }
  // Two overlapping requests launch the OS dialog twice and can leave the
  // permission result racing the resume event. Share one request per burst.
  pendingDevicePermissionRequest ??= PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  ).catch(() => null);
  try {
    return await pendingDevicePermissionRequest;
  } finally {
    pendingDevicePermissionRequest = null;
  }
}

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
    if (!(await shouldRegisterDeviceToken())) {
      return;
    }
    try {
      const token = await messaging.getToken();
      if (token && !isCancelled()) {
        await onToken(token, 'web');
      }
    } catch (error) {
      if (!warnedNativeTokenAcquireFailed) {
        warnedNativeTokenAcquireFailed = true;
        logger.warn(
          'Device FCM token acquisition failed: push notifications stay off ' +
            'until the next token refresh.',
          error,
        );
      }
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

async function registerTokenWithBackend(
  token: string,
  kind: NotificationTokenKind,
  idToken: string,
): Promise<void> {
  await registerFCMToken(token, kind, idToken);
  rememberPushToken(token, kind);
  await updateSessionFcmToken(token).catch(() => undefined);
}

export function useFCMToken(): void {
  const { getIdToken, isAuthenticated, uid } = useSession();
  const tokenRef = useRef<string | null>(null);
  const idTokenRef = useRef<string | null>(null);
  const ownerUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !uid) {
      idTokenRef.current = null;
      tokenRef.current = null;
      ownerUidRef.current = null;
      return;
    }

    if (ownerUidRef.current !== uid) {
      ownerUidRef.current = uid;
      tokenRef.current = null;
      idTokenRef.current = null;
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
      .catch((err: unknown) => {
        console.warn(
          `[FCM] could not register a push token for uid ${uid}:`,
          err,
        );
      });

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
        .catch((err: unknown) => {
          console.warn(
            `[FCM] could not re-register a push token for uid ${uid}:`,
            err,
          );
        });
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
  }, [getIdToken, isAuthenticated, uid]);
}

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

  await registerWebTokenCore(
    (token, kind) => registerTokenWithBackend(token, kind, idToken),
    () => false,
  ).catch(() => undefined);
  return true;
}
