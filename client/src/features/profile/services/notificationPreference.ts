import { Platform } from 'react-native';
import { hasNativeFirebaseMessaging } from '../../../services/firebase/firebase';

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
 * Display-only read of the device notification permission state.
 * - Android consults the native FCM SDK (`@react-native-firebase/messaging`
 *   hasPermission), which reflects the POST_NOTIFICATIONS verdict.
 * - Web reads the browser Notification API.
 * Everywhere else, or when the lookup fails, it safely defaults to enabled.
 * Failures never throw.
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
  // DENIED.
  if (status === 0) {
    return false;
  }
  // NOT_DETERMINED — the OS has not asked yet: default to enabled.
  return true;
}
