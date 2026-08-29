import { Platform } from 'react-native';
import Constants from 'expo-constants';

import { getFirebaseApp } from '../../../services/firebase/firebase';

type ExpoNotificationsModule = typeof import('expo-notifications');

type SubscriptionHandle = (() => void) | { remove: () => void };

function isAndroid(): boolean {
  return Platform.OS === 'android';
}

function inExpoGo(): boolean {
  return Constants.executionEnvironment === 'storeClient';
}

function loadExpoNotifications(): Promise<ExpoNotificationsModule | null> {
  if (!isAndroid() || inExpoGo()) {
    return Promise.resolve(null);
  }

  return import('expo-notifications');
}

/**
 * Reacts to the user tapping a delivered notification (cold + warm start)
 * by forwarding the push payload (ticketId) to the app.
 */
function onExpoNotificationTapped(
  onTapped: (data: Record<string, unknown>) => void,
): () => void {
  let unsubscribe: SubscriptionHandle | null = null;

  void loadExpoNotifications().then((Notifications) => {
    if (!Notifications) {
      return;
    }

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response?.notification?.request?.content?.data) {
        onTapped(response.notification.request.content.data);
      }
    });

    unsubscribe = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        onTapped(response.notification.request.content.data ?? {});
      },
    );
  });

  return () => {
    if (typeof unsubscribe === 'function') {
      unsubscribe();
    } else {
      unsubscribe?.remove();
    }
  };
}

/**
 * Reacts to a notification that arrives while the Android app is in the
 * foreground. expo-notifications presents a banner for these via
 * `setNotificationHandler` (`shouldShowBanner`), and this listener surfaces
 * the payload to the app so the foreground experience mirrors the background
 * one.
 */
function onExpoNotificationReceived(
  onReceived: (notification: unknown) => void,
): () => void {
  let unsubscribe: SubscriptionHandle | null = null;

  void loadExpoNotifications().then((Notifications) => {
    if (!Notifications) {
      return;
    }

    unsubscribe = Notifications.addNotificationReceivedListener(
      (notification) => {
        onReceived(notification);
      },
    );
  });

  return () => {
    if (typeof unsubscribe === 'function') {
      unsubscribe();
    } else {
      unsubscribe?.remove();
    }
  };
}

/**
 * Web push keeps using the Firebase JS SDK (firebase/messaging) with the
 * service worker handling background delivery; Android uses expo-notifications
 * (Expo push service). OS-level notifications are the UX — there is no
 * in-app banner anymore (spec 012 moved off the app UI entirely).
 */
export function configureNotificationHandler(): void {
  if (Platform.OS !== 'android') {
    return;
  }

  void import('expo-notifications').then((Notifications) => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  });
}

export function addNotificationListeners(
  onReceived: (notification: unknown) => void,
  onTapped: (data: Record<string, unknown>) => void,
): () => void {
  if (Platform.OS === 'web') {
    return addWebNotificationListeners(onReceived, onTapped);
  }

  if (Platform.OS === 'android') {
    const stopTapped = onExpoNotificationTapped(onTapped);
    const stopReceived = onExpoNotificationReceived(onReceived);

    return () => {
      stopTapped();
      stopReceived();
    };
  }

  return () => {};
}

function addWebNotificationListeners(
  onReceived: (notification: unknown) => void,
  _onTapped: (data: Record<string, unknown>) => void,
): () => void {
  let unsubscribe: (() => void) | null = null;

  import('firebase/messaging')
    .then(({ getMessaging, onMessage, isSupported }) => {
      isSupported().then((supported) => {
        if (!supported) {
          return;
        }

        try {
          const app = getFirebaseApp();
          const messaging = getMessaging(app);

          unsubscribe = onMessage(messaging, (payload) => {
            onReceived(payload);

            const title = payload.notification?.title ?? 'New Notification';
            const body = payload.notification?.body ?? '';

            const permission =
              typeof Notification !== 'undefined'
                ? Notification.permission
                : 'unsupported';

            if (permission === 'granted') {
              const ticketId = payload.data?.ticketId;

              const notification = new Notification(title, {
                body,
                icon: '/app-icon-192.png',
                badge: '/app-icon-192.png',
                tag: `everest-ticket-${ticketId ?? 'push'}`,
              });

              notification.onclick = () => {
                window.focus();

                if (ticketId) {
                  window.postMessage(
                    { type: 'OPEN_TICKET', ticketId },
                    window.location.origin,
                  );
                }
              };
            }
          });
        } catch (err) {
          console.error('[Notification] Failed to set up web onMessage:', err);
        }
      });
    })
    .catch(() => undefined);

  return () => {
    unsubscribe?.();
  };
}
