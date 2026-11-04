import { Image, NativeModules, Platform } from 'react-native';

import { palette } from '../../../theme/colors';
import { getNotificationsEnabledSync } from '../../profile/services/notificationPreference';
import strings from '../../../constants/strings.json';

import appLogoSrc from '../../../../assets/images/e-canteen-logo.png';

const TICKET_CHANNEL_ID = 'tickets';
const ORDERS_CHANNEL_ID = 'orders';

const NOTIFICATION_ACCENT_COLOR = palette.brandYellow;

function getAppLogoUri(): string | undefined {
  try {
    return Image.resolveAssetSource(appLogoSrc)?.uri;
  } catch {
    return undefined;
  }
}

export type WebNotificationDiagnostic = {
  swSeenAt?: string;
  receivedAt?: string;
  lastReceived?: string;
};

let webDiagnostic: WebNotificationDiagnostic = {};

export function getWebNotificationDiagnostic(): WebNotificationDiagnostic {
  return { ...webDiagnostic };
}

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

async function displayAndroidNotification(
  notifee: NotifeeModule['default'] | undefined,
  remoteMessage: RemoteMessage | undefined,
): Promise<void> {
  if (!notifee || !remoteMessage) {
    return;
  }

  if (!getNotificationsEnabledSync()) {
    return;
  }

  const data = (remoteMessage.data ?? {}) as Record<string, string>;

  const title =
    remoteMessage.notification?.title ??
    data.title ??
    strings.common.newNotification;

  const body = remoteMessage.notification?.body ?? data.body ?? '';

  const isTicket = typeof data.ticketId === 'string';
  const appLogoUri = getAppLogoUri();

  await notifee.displayNotification({
    title,
    body,
    data,
    android: {
      channelId: isTicket ? TICKET_CHANNEL_ID : ORDERS_CHANNEL_ID,
      pressAction: { id: 'default' },
      color: NOTIFICATION_ACCENT_COLOR,
      ...(appLogoUri ? { largeIcon: appLogoUri } : {}),
      ...(typeof data.tag === 'string' && data.tag.length > 0
        ? { notification: { tag: data.tag } }
        : {}),
    },
  });
}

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
  onTapped: (data: Record<string, unknown>) => void,
): () => void {
  if (Platform.OS === 'web') {
    return addWebNotificationListeners(onTapped);
  }

  if (isAndroid()) {
    return hasNotifeeNativeModule()
      ? addAndroidNotificationListeners(onTapped)
      : () => {};
  }

  return () => {};
}

function addAndroidNotificationListeners(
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

      applied.add(
        notifee.onForegroundEvent(({ type, detail }) => {
          if (type === EventType.PRESS && detail?.notification) {
            onTapped(detail.notification.data ?? {});
          }
        }),
      );

      const initial = await notifee.getInitialNotification();

      if (initial?.notification?.data) {
        onTapped(initial.notification.data);
      }

      const messagingModule = await loadFireMessaging();

      if (!messagingModule) {
        return;
      }

      applied.add(
        messagingModule.getMessaging().onMessage((remoteMessage) => {
          void displayAndroidNotification(notifee, remoteMessage);
        }),
      );

      dispose = () => {
        for (const unsub of applied) {
          try {
            unsub();
          } catch {
            // A listener that already threw on removal must not block the
            // rest of the cleanup.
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
  onTapped: (data: Record<string, unknown>) => void,
): () => void {
  const supported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator;

  if (!supported) {
    return () => {};
  }

  let unsubscribe: (() => void) | null = null;

  const swMessageHandler = (event: MessageEvent) => {
    const type = event.data?.type;

    if (type === 'OPEN_TICKET' && event.data.ticketId) {
      onTapped({
        ticketId: event.data.ticketId,
        ...(typeof event.data.ticketType === 'string' && event.data.ticketType
          ? { type: event.data.ticketType }
          : {}),
      });

      return;
    }

    if (type === 'OPEN_ORDERS') {
      onTapped({ type: 'open-orders' });
      return;
    }

    if (type === 'PUSH_SEEN') {
      webDiagnostic = {
        ...webDiagnostic,
        swSeenAt: new Date().toLocaleTimeString(),
      };
    }
  };

  navigator.serviceWorker.addEventListener('message', swMessageHandler);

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
              webDiagnostic = {
                ...webDiagnostic,
                receivedAt: new Date().toLocaleTimeString(),
                lastReceived:
                  payload.notification?.title ??
                  (typeof payload.data?.title === 'string'
                    ? payload.data.title
                    : '') ??
                  'push',
              };
            });
          })
          .catch(() => undefined);
      }),
    )
    .catch(() => undefined);

  return () => {
    unsubscribe?.();

    navigator.serviceWorker.removeEventListener('message', swMessageHandler);
  };
}
