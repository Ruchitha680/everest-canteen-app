import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { hasNativeFirebaseMessaging } from '../../../services/firebase/firebase';

const PREFERENCE_STORAGE_KEY = 'profile.notifications-enabled.v1';

type Listener = (enabled: boolean) => void;

let cachedPreference: boolean | null =
  typeof Notification !== 'undefined' && Notification.permission === 'granted'
    ? true
    : null;
const listeners = new Set<Listener>();

export type DevicePermissionReader = () => Promise<number | null>;

/** Reads the Android POST_NOTIFICATIONS verdict via the native FCM SDK. */
async function readFCMAndroidPermission(): Promise<number | null> {
  if (!hasNativeFirebaseMessaging()) {
    return null;
  }
  const { getMessaging } = await import('@react-native-firebase/messaging');
  return getMessaging().hasPermission();
}

/**
 * Reads the device notification permission state.
 * - Android consults the native FCM SDK (`@react-native-firebase/messaging`
 *   hasPermission), which reflects the POST_NOTIFICATIONS verdict.
 * - Web reads the browser Notification API.
 * Notifications are never reported as enabled before the user has actually
 * granted permission: an unanswered prompt (NOT_DETERMINED) reads as disabled,
 * and an unsupported platform without a browser Notification API reads as
 * enabled only as a last-resort neutral default. Failures never throw.
 */
export async function readNotificationsEnabled(
  readPermission: DevicePermissionReader = () =>
    Platform.OS === 'android'
      ? readFCMAndroidPermission()
      : Promise.resolve(null),
): Promise<boolean> {
  const status = await readPermission().catch(() => null);

  if (status === null) {
    if (typeof globalThis.Notification !== 'undefined') {
      return globalThis.Notification.permission === 'granted';
    }
    return true;
  }

  // AUTHORIZED / PROVISIONAL / EPHEMERAL.
  if (status >= 1) {
    return true;
  }
  // DENIED or NOT_DETERMINED — the prompt was refused or never answered, so
  // notifications must not be treated as enabled.
  return false;
}

/**
 * Composite read of the user's notification preference: the stored toggle
 * when set, otherwise the device permission. This is what the Profile screen
 * displays and what gates notification delivery — the shown status always
 * matches what will actually be delivered.
 */
export async function readNotificationPreference(): Promise<boolean> {
  if (cachedPreference !== null) {
    return cachedPreference;
  }
  const persisted = await AsyncStorage.getItem(PREFERENCE_STORAGE_KEY).catch(
    () => null,
  );
  if (persisted !== null) {
    cachedPreference = persisted === 'true';
    return cachedPreference;
  }
  const permission = await readNotificationsEnabled();
  cachedPreference = permission;
  return permission;
}

/**
 * Persists the user's notification toggle. Turning notifications ON requires
 * the device permission, which the caller requests before calling this.
 */
export async function setNotificationPreference(
  enabled: boolean,
): Promise<void> {
  cachedPreference = enabled;
  listeners.forEach((listener) => listener(enabled));
  if (enabled) {
    await AsyncStorage.setItem(PREFERENCE_STORAGE_KEY, 'true').catch(() => {});
  } else {
    await AsyncStorage.removeItem(PREFERENCE_STORAGE_KEY).catch(() => {});
  }
}

/** Synchronous in-memory read used by delivery paths that must not await. */
export function getNotificationsEnabledSync(): boolean {
  if (cachedPreference !== null) {
    return cachedPreference;
  }
  // Before AsyncStorage hydrates, default to the browser permission state
  // so granted notifications are never silently dropped on startup.
  if (
    typeof Notification !== 'undefined' &&
    Notification.permission === 'granted'
  ) {
    return true;
  }
  return false;
}

export function subscribeNotificationsEnabled(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Keep the in-memory preference hydrated for non-React code paths (e.g. the
// notification display listeners) so the stored toggle is respected without
// an async read at delivery time.
void AsyncStorage.getItem(PREFERENCE_STORAGE_KEY)
  .then((raw) => {
    if (raw !== null) {
      cachedPreference = raw === 'true';
    }
  })
  .catch(() => {});

/**
 * Requests the notification permission when the user turns the toggle ON so
 * the requested state matches what the OS will actually deliver:
 * - Android prompts for POST_NOTIFICATIONS.
 * - Web prompts via the browser Notification API.
 * Already-decided platforms resolve without a prompt. Returns true only when
 * permission is granted.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const { requestDeviceNotificationPermission } =
      await import('../../../features/notifications/hooks/useFCMToken');
    const result = await requestDeviceNotificationPermission();
    return result === 'granted';
  }
  if (Platform.OS === 'web' && typeof globalThis.Notification !== 'undefined') {
    const permission = globalThis.Notification.permission;
    if (permission === 'granted') {
      return true;
    }
    if (permission === 'denied') {
      return false;
    }
    const result = await globalThis.Notification.requestPermission();
    return result === 'granted';
  }
  return true;
}
