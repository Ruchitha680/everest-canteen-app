import { Platform } from 'react-native';

import {
  onNativeForegroundMessage,
  onNativeNotificationOpenedApp,
  setNativeBackgroundMessageHandler,
} from './nativeMessaging';

/**
 * Web keeps using the Firebase JS SDK (firebase/messaging); Android uses the
 * native FCM SDK (@react-native-firebase/messaging).
 */

export function configureNotificationHandler(): void {
  // Android: onMessage/notification-click are wired up in
  // addNotificationListeners() below. Nothing to configure eagerly on Web —
  // the service worker / onMessage listener handles both foreground and
  // background delivery there. Intentionally a no-op on iOS (unsupported).
}

// The background handler must be registered OUTSIDE any component lifecycle so
// it is in place before the JS runtime hands control over a cold-start push.
if (Platform.OS === 'android') {
  setNativeBackgroundMessageHandler(async (message) => {
    console.log(
      '[Notification] Background message received:',
      message?.notificationId ?? '',
    );
  });
}

export function addNotificationListeners(
  onReceived: (notification: unknown) => void,
  onTapped: (response: unknown) => void,
): () => void {
  if (Platform.OS === 'web') {
    return addWebNotificationListeners(onReceived);
  }
  if (Platform.OS === 'android') {
    const removeReceived = onNativeForegroundMessage((message) => {
      onReceived(message);
    });
    const removeOpened = onNativeNotificationOpenedApp((message) => {
      onTapped(message);
    });
    return () => {
      removeReceived();
      removeOpened();
    };
  }
  return () => {};
}

function addWebNotificationListeners(
  onReceived: (notification: unknown) => void,
): () => void {
  let unsubscribe: (() => void) | null = null;

  import('firebase/messaging')
    .then(({ getMessaging, onMessage, isSupported }) => {
      isSupported().then((supported) => {
        if (!supported) {
          console.warn(
            '[Notification] Firebase Messaging not supported on this browser',
          );
          return;
        }
        import('firebase/app').then(({ getApp, getApps }) => {
          const app = getApps().length > 0 ? getApp() : undefined;
          if (!app) {
            console.warn('[Notification] Firebase app not found for onMessage');
            return;
          }
          const messaging = getMessaging(app);
          console.log('[Notification] Web onMessage listener registered');
          unsubscribe = onMessage(messaging, (payload) => {
            console.log(
              '[Notification] Web foreground message received:',
              JSON.stringify(payload),
            );

            // Do NOT show a page-level notification here: the registered
            // service worker (firebase-messaging-sw.js) already renders every
            // push with the app logo in both foreground and background.
            // Showing another one here produces a duplicate banner on the same
            // device (one with the logo, one without).

            onReceived(payload);
          });
        });
      });
    })
    .catch((err) => {
      console.error('[Notification] Failed to set up web onMessage:', err);
    });

  return () => {
    unsubscribe?.();
  };
}
