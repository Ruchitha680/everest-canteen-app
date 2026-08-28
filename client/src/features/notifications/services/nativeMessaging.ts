import { Platform } from 'react-native';

/**
 * Thin wrapper around @react-native-firebase/messaging used ONLY on Android.
 *
 * The Web experience keeps using the Firebase JS SDK (firebase/messaging), so
 * these helpers are strict no-ops away from Android. The native module is
 * lazily required inside each call so it is never evaluated on Web (or inside
 * Expo Go, where the native module is absent) — importing it eagerly would
 * crash those targets at load time.
 *
 * NOTE: native FCM requires a development build (it does not run in Expo Go)
 * and a valid Firebase Android config (google-services.json).
 */

type NativeMessagingModule = typeof import('@react-native-firebase/messaging');
type NativeAppModule = typeof import('@react-native-firebase/app');
type Unsubscribe = () => void;

interface RemoteMessageLike {
  notification?: {
    title?: string | null;
    body?: string | null;
  } | null;
  data?: Record<string, string>;
  notificationId?: string;
}

function isAndroid(): boolean {
  return Platform.OS === 'android';
}

function loadNative(): {
  messaging: NativeMessagingModule;
  app: NativeAppModule;
} | null {
  if (!isAndroid()) {
    return null;
  }
  try {
    // Lazy require keeps the native module out of the Web bundle/runtime.
    // prettier-ignore
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const messaging = require('@react-native-firebase/messaging') as NativeMessagingModule;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require('@react-native-firebase/app') as NativeAppModule;
    return { messaging, app };
  } catch {
    return null;
  }
}

/**
 * Android 13+ requires the POST_NOTIFICATIONS runtime permission before a
 * message can be displayed. requestPermission() triggers that prompt and
 * returns the resulting authorization status (-1 not determined, 0 denied,
 * 1 authorized).
 */
export async function getNativeDeviceToken(): Promise<string | null> {
  const native = loadNative();
  if (!native) {
    return null;
  }
  try {
    const { messaging, app } = native;
    const instance = messaging.getMessaging(app.getApp());
    const status = await messaging.requestPermission(instance);
    if (status === -1 || status === 0) {
      console.log('[FCM] Notification permission denied on Android');
      return null;
    }
    const token = await messaging.getToken(instance);
    return token || null;
  } catch (err) {
    console.error('[FCM] Native Android token error:', err);
    return null;
  }
}

/** Foreground message listener for Android (mirrors Web onMessage). */
export function onNativeForegroundMessage(
  onReceived: (message: RemoteMessageLike) => void,
): Unsubscribe {
  const native = loadNative();
  if (!native) {
    return () => {};
  }
  try {
    const { messaging, app } = native;
    const instance = messaging.getMessaging(app.getApp());
    return messaging.onMessage(instance, (message) => {
      onReceived(message as unknown as RemoteMessageLike);
    });
  } catch {
    return () => {};
  }
}

/** Reacts to a notification tap that opened the app (Android). */
export function onNativeNotificationOpenedApp(
  onOpened: (message: RemoteMessageLike) => void,
): Unsubscribe {
  const native = loadNative();
  if (!native) {
    return () => {};
  }
  try {
    const { messaging, app } = native;
    const instance = messaging.getMessaging(app.getApp());
    const sub = messaging.onNotificationOpenedApp(instance, (message) => {
      onOpened(message as unknown as RemoteMessageLike);
    });
    return sub as unknown as Unsubscribe;
  } catch {
    return () => {};
  }
}

/** FCM token refresh listener (Android). */
export function onNativeTokenRefresh(
  onRefresh: (token: string) => void,
): Unsubscribe {
  const native = loadNative();
  if (!native) {
    return () => {};
  }
  try {
    const { messaging, app } = native;
    const instance = messaging.getMessaging(app.getApp());
    return messaging.onTokenRefresh(instance, (token) => {
      onRefresh(token);
    });
  } catch {
    return () => {};
  }
}

/**
 * Registers the handler invoked when a data/notification message arrives while
 * the Android app is in the background/terminated. Must be called at module
 * top-level (outside React), not from inside a hook/effect.
 */
export function setNativeBackgroundMessageHandler(
  handler: (message: RemoteMessageLike) => Promise<void>,
): void {
  const native = loadNative();
  if (!native) {
    return;
  }
  try {
    const { messaging, app } = native;
    const instance = messaging.getMessaging(app.getApp());
    messaging.setBackgroundMessageHandler(instance, (message) =>
      handler(message as unknown as RemoteMessageLike),
    );
  } catch {
    // No native module; nothing to register.
  }
}

/**
 * Creates the dedicated high-importance `orders` notification channel.
 *
 * Android 8+ requires a channel for the banner to appear, and Android will not
 * raise the importance of an already-created channel. RNFirebase/expo create a
 * `default` channel at low importance, so a shared `default` channel suppresses
 * the heads-up banner. Creating `orders` fresh at MAX (and calling this at
 * startup) ensures both foreground local notifications and background FCM
 * notifications (routed here via the manifest
 * `default_notification_channel_id=orders`) are visible to the user.
 *
 * `expo-notifications` is required lazily so Web and Expo Go (no native
 * module) are unaffected.
 */
export async function ensureOrdersChannel(): Promise<void> {
  if (!isAndroid()) {
    return;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications');
    await Notifications.setNotificationChannelAsync('orders', {
      name: 'Orders',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#E3A73B',
    });
  } catch {
    // Non-fatal: report nothing; a later display will retry.
  }
}

/**
 * Shows a visible system notification on Android via expo-notifications.
 *
 * Native FCM auto-displays notifications only when the app is in the
 * background/terminated. In the foreground the JS runtime is responsible for
 * presenting them, so we schedule an immediate local notification with the
 * FCM payload's title/body.
 *
 * `expo-notifications` is required lazily so Web and Expo Go (no native
 * module) are unaffected. Any failure here is non-fatal — it should never
 * break the message pipeline.
 */
export async function displayNativeNotification(
  message: RemoteMessageLike,
): Promise<void> {
  if (!isAndroid()) {
    return;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications');

    await ensureOrdersChannel();

    // Present while the app is in the foreground.
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });

    // `channelId` in the trigger routes the notification to the high-importance
    // `orders` channel so it shows up in the status bar / heads-up banner.
    await Notifications.scheduleNotificationAsync({
      content: {
        title: message.notification?.title ?? 'Everest Canteen',
        body: message.notification?.body ?? 'You have a new notification',
        ...(message.data ? { data: message.data } : {}),
      },
      trigger: { channelId: 'orders' },
    });
    console.log('[FCM] Foreground notification displayed on Android');
  } catch (err) {
    console.log('[FCM] Foreground display via expo-notifications failed:', err);
  }
}
