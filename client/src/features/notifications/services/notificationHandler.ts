import { Platform } from 'react-native';
import Constants from 'expo-constants';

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
 * Reacts to the user tapping a delivered notification (cold + warm start) by
 * forwarding the push payload (ticketId) to the app.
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
 * Web push keeps using the Firebase JS SDK (firebase/messaging) with the
 * service worker handling background delivery; Android uses expo-notifications
 * (Expo push service). OS-level notifications are the UX — there is no in-app
 * banner anymore (spec 012 moved off the app UI entirely).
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
    return onExpoNotificationTapped(onTapped);
  }
  return () => {};
}

function addWebNotificationListeners(
  onReceived: (notification: unknown) => void,
  _onTapped: (data: Record<string, unknown>) => void,
): () => void {
  let unsubscribe: (() => void) | null = null;

  const onSwiMessage = (event: MessageEvent): void => {
    const data = event.data;
    if (!data || typeof data !== 'object') {
      return;
    }
    const msg = data as { type?: string; payload?: unknown };
    if (msg.type === 'PUSH_SEEN' || msg.type === 'PUSH_BACKGROUND') {
      console.log(
        `[PUSH-DEBUG] Page heard SW relay ${String(msg.type)}:`,
        JSON.stringify(msg.payload ?? ''),
      );
    }
  };
  navigator.serviceWorker.addEventListener('message', onSwiMessage);

  void navigator.serviceWorker
    .getRegistration()
    .then((registration) => {
      console.log(
        '[PUSH-DEBUG] SW registration:',
        registration ? `scope=${registration.scope}` : 'NONE',
        'controller=',
        navigator.serviceWorker.controller ? 'yes' : 'no',
      );
      return registration?.pushManager.getSubscription() ?? null;
    })
    .then((subscription) => {
      if (subscription) {
        console.log('[PUSH-DEBUG] push subscription:', subscription.endpoint);
      } else {
        console.warn('[PUSH-DEBUG] NO push subscription registered');
      }
    })
    .catch((err) => {
      console.error('[PUSH-DEBUG] subscription check error:', err);
    });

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
          console.log('[PUSH-DEBUG] onMessage listener registered');
          unsubscribe = onMessage(messaging, (payload) => {
            console.log(
              '[PUSH-DEBUG] PAGE onMessage received payload:',
              JSON.stringify(payload),
            );
            onReceived(payload);

            const title = payload.notification?.title ?? 'New Notification';
            const body = payload.notification?.body ?? '';

            const permission =
              typeof Notification !== 'undefined'
                ? Notification.permission
                : 'unsupported';
            console.log('[PUSH-DEBUG] Notification.permission =', permission);

            if (permission === 'granted') {
              const ticketId = payload.data?.ticketId;
              const notification = new Notification(title, {
                body,
                icon: '/app-icon-192.png',
                badge: '/app-icon-192.png',
                tag: `everest-ticket-${ticketId ?? 'push'}`,
              });
              console.log(
                '[PUSH-DEBUG] Page displayed Notification:',
                title,
                body,
              );
              notification.onclick = () => {
                window.focus();
                if (ticketId) {
                  window.postMessage(
                    { type: 'OPEN_TICKET', ticketId },
                    window.location.origin,
                  );
                }
              };
            } else {
              console.warn(
                '[PUSH-DEBUG] Cannot display page Notification (permission ' +
                  permission +
                  ')',
              );
            }
          });
        });
      });
    })
    .catch((err) => {
      console.error('[Notification] Failed to set up web onMessage:', err);
    });

  return () => {
    unsubscribe?.();
    navigator.serviceWorker.removeEventListener('message', onSwiMessage);
  };
}
