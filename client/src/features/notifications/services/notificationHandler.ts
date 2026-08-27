import { Platform } from 'react-native';

interface NotificationModule {
  setNotificationHandler: (handler: {
    handleNotification: () => Promise<{
      shouldShowAlert: boolean;
      shouldPlaySound: boolean;
      shouldSetBadge: boolean;
    }>;
  }) => void;
  addNotificationReceivedListener: (
    callback: (notification: unknown) => void,
  ) => { remove: () => void };
  addNotificationResponseReceivedListener: (
    callback: (response: unknown) => void,
  ) => { remove: () => void };
}

function getNotifications(): NotificationModule | null {
  if (Platform.OS === 'web') {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as NotificationModule;
  } catch {
    return null;
  }
}

export function configureNotificationHandler(): void {
  const Notifications = getNotifications();
  if (!Notifications) {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function addNotificationListeners(
  onReceived: (notification: unknown) => void,
  onTapped: (response: unknown) => void,
): () => void {
  if (Platform.OS === 'web') {
    return addWebNotificationListeners(onReceived);
  }

  const Notifications = getNotifications();
  if (!Notifications) {
    return () => {};
  }

  const receivedSubscription = Notifications.addNotificationReceivedListener(
    (notification) => {
      onReceived(notification);
    },
  );

  const responseSubscription =
    Notifications.addNotificationResponseReceivedListener((response) => {
      onTapped(response);
    });

  return () => {
    receivedSubscription.remove();
    responseSubscription.remove();
  };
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
            const title = payload.notification?.title ?? 'New Notification';
            const body = payload.notification?.body ?? '';

            if (
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              new Notification(title, { body });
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
