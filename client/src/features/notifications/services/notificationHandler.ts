import { Platform } from 'react-native';

import {
  displayNativeNotification,
  ensureOrdersChannel,
  onNativeForegroundMessage,
  onNativeNotificationOpenedApp,
  setNativeBackgroundMessageHandler,
} from './nativeMessaging';

/**
 * Web keeps using the Firebase JS SDK (firebase/messaging); Android uses the
 * native FCM SDK (@react-native-firebase/messaging).
 */

export async function configureNotificationHandler(): Promise<void> {
  // Ensure the high-importance `orders` channel exists at startup so background
  // FCM notifications (routed via the manifest default_notification_channel_id)
  // are visible even before any message is delivered. Web/iOS no-ops.
  await ensureOrdersChannel();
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
      // Native FCM does NOT auto-display notifications in the foreground, so
      // show a local notification ourselves (see displayNativeNotification).
      void displayNativeNotification(message);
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

            // Foreground: the page is responsible for showing the notification
            // (with the app logo). The service worker has no push display
            // handler, and FCM auto-displays only in the background, so this is
            // the single foreground notification per message.
            const title = payload.notification?.title ?? 'Everest Canteen';
            const body =
              payload.notification?.body ?? 'You have a new notification';

            if (
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              new Notification(title, { body, icon: '/favicon.ico' });
            }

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
