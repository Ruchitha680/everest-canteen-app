import { NativeModules, Platform } from 'react-native';
import { getNotificationsEnabledSync } from '../../profile/services/notificationPreference';

const TICKET_CHANNEL_ID = 'tickets';
const ORDERS_CHANNEL_ID = 'orders';

function isAndroid(): boolean {
  return Platform.OS === 'android';
}

function hasNotifeeNativeModule(): boolean {
  return NativeModules.NotifeeApiModule != null;
}

type NotifeeModule = typeof import('@notifee/react-native');
type FireMessagingModule = typeof import('@react-native-firebase/messaging');
type RemoteMessage = {
  notification?: {
    title?: string | null;
    body?: string | null;
  } | null;
  data?: Record<string, unknown> | null;
};

// Lazy singletons: both channel setup and listener wiring need the same
// native modules; caching the load keeps a single import (and a single native
// instance) and never executes these bundles on web.
let notifeePromise: Promise<NotifeeModule | undefined> | undefined;
function loadNotifee(): Promise<NotifeeModule | undefined> {
  notifeePromise ??= import('@notifee/react-native').catch(() => undefined);
  return notifeePromise;
}

let fireMessagingPromise: Promise<FireMessagingModule | undefined> | undefined;
function loadFireMessaging(): Promise<FireMessagingModule | undefined> {
  fireMessagingPromise ??= import('@react-native-firebase/messaging').catch(
    () => undefined,
  );
  return fireMessagingPromise;
}

/**
 * Displays an FCM message as an OS notification on Android via Notifee. The
 * channel is chosen from the payload so order confirmations ("orders") and
 * raised tickets ("tickets") surface under their own channel.
 */
async function displayAndroidNotification(
  notifee: NotifeeModule['default'] | undefined,
  remoteMessage: RemoteMessage | undefined,
): Promise<void> {
  if (!notifee || !remoteMessage) {
    return;
  }
  // Respect the user's in-app notification toggle (foreground delivery).
  if (!getNotificationsEnabledSync()) {
    return;
  }
  const data = (remoteMessage.data ?? {}) as Record<string, string>;
  const title =
    remoteMessage.notification?.title ?? data.title ?? 'New Notification';
  const body = remoteMessage.notification?.body ?? data.body ?? '';
  const isTicket = typeof data.ticketId === 'string';

  await notifee.displayNotification({
    title,
    body,
    data,
    android: {
      channelId: isTicket ? TICKET_CHANNEL_ID : ORDERS_CHANNEL_ID,
      pressAction: { id: 'default' },
      ...(typeof data.tag === 'string' && data.tag.length > 0
        ? { notification: { tag: data.tag } }
        : {}),
    },
  });
}

/**
 * Registers the Android push stack once at app startup:
 * - creates the Notifee notification channels,
 * - installs the FCM headless handler so pushes arriving while the app is
 *   killed or backgrounded are still rendered as OS notifications.
 */
export function configureNotificationHandler(): void {
  if (!isAndroid() || !hasNotifeeNativeModule()) {
    return;
  }
  void (async () => {
    try {
      const notifeeModule = await loadNotifee();
      const notifee = notifeeModule?.default;
      if (!notifeeModule || !notifee) {
        return;
      }
      const { AndroidImportance } = notifeeModule;

      await notifee.createChannel({
        id: TICKET_CHANNEL_ID,
        name: 'Tickets',
        importance: AndroidImportance.HIGH,
      });
      await notifee.createChannel({
        id: ORDERS_CHANNEL_ID,
        name: 'Orders',
        importance: AndroidImportance.HIGH,
      });

      const messagingModule = await loadFireMessaging();
      if (!messagingModule) {
        return;
      }
      messagingModule
        .getMessaging()
        .setBackgroundMessageHandler(async (remoteMessage) => {
          await displayAndroidNotification(notifee, remoteMessage);
        });
    } catch {
      return;
    }
  })();
}

export function addNotificationListeners(
  onReceived: (notification: unknown) => void,
  onTapped: (data: Record<string, unknown>) => void,
): () => void {
  if (Platform.OS === 'web') {
    return addWebNotificationListeners(onReceived, onTapped);
  }
  if (isAndroid()) {
    return hasNotifeeNativeModule()
      ? addAndroidNotificationListeners(onReceived, onTapped)
      : () => {};
  }
  return () => {};
}

function addAndroidNotificationListeners(
  onReceived: (notification: unknown) => void,
  onTapped: (data: Record<string, unknown>) => void,
): () => void {
  let dispose: (() => void) | null = null;

  void (async () => {
    try {
      const notifeeModule = await loadNotifee();
      const notifee = notifeeModule?.default;
      if (!notifeeModule || !notifee) {
        return;
      }
      const { EventType } = notifeeModule;

      const applied = new Set<() => void>();

      // Tap handling: notification pressed while the app is in the foreground
      // or in the background but still running.
      applied.add(
        notifee.onForegroundEvent(({ type, detail }) => {
          if (type === EventType.PRESS && detail?.notification) {
            onTapped(detail.notification.data ?? {});
          }
        }),
      );

      // Warm start: a notification tap that launched the app.
      const initial = await notifee.getInitialNotification();
      if (initial?.notification?.data) {
        onTapped(initial.notification.data);
      }

      // Foreground delivery: FCM messages do not display on their own while the
      // app holds the screen, so render them with Notifee and surface them.
      const messagingModule = await loadFireMessaging();
      if (!messagingModule) {
        return;
      }
      applied.add(
        messagingModule.getMessaging().onMessage((remoteMessage) => {
          onReceived(remoteMessage);
          void displayAndroidNotification(notifee, remoteMessage);
        }),
      );

      dispose = () => {
        for (const unsub of applied) {
          try {
            unsub();
          } catch {
            // Listener already removed — non-fatal.
          }
        }
        applied.clear();
      };
    } catch {
      return;
    }
  })();

  return () => {
    dispose?.();
  };
}

function addWebNotificationListeners(
  onReceived: (notification: unknown) => void,
  _onTapped: (data: Record<string, unknown>) => void,
): () => void {
  // The Firebase web messaging SDK throws `messaging/unsupported-browser`
  // when Service Workers are unavailable (including native runtimes). Only
  // attempt the web push stack when the browser truly supports it, and never
  // let a nested rejection surface as an uncaught error.
  const supported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator;

  if (!supported) {
    return () => {};
  }

  let unsubscribe: (() => void) | null = null;

  import('firebase/messaging')
    .then(({ getMessaging, onMessage, isSupported }) =>
      isSupported().then((ok) => {
        if (!ok) {
          return;
        }
        import('firebase/app')
          .then(({ getApp, getApps }) => {
            const app = getApps().length > 0 ? getApp() : undefined;
            if (!app) {
              return;
            }
            const messaging = getMessaging(app);
            unsubscribe = onMessage(messaging, (payload) => {
              onReceived(payload);

              const title =
                payload.notification?.title ??
                (payload.data?.title as string) ??
                'New Notification';
              const body =
                payload.notification?.body ??
                (payload.data?.body as string) ??
                '';

              const permission =
                typeof Notification !== 'undefined'
                  ? Notification.permission
                  : 'unsupported';

              // Respect the user's in-app notification toggle.
              const enabled = getNotificationsEnabledSync();

              if (permission === 'granted' && enabled) {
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
          })
          .catch(() => undefined);
      }),
    )
    .catch(() => undefined);

  return () => {
    unsubscribe?.();
  };
}
