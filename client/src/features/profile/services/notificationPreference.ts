import Constants from 'expo-constants';

interface NotificationPermissionsModule {
  getPermissionsAsync: () => Promise<{ granted: boolean }>;
}

/**
 * Display-only read of the device notification permission state. Inside Expo
 * Go the native lookup is skipped entirely: expo-notifications throws an
 * unrecoverable invariant there (Android remote-push support was removed with
 * SDK 53) the moment the module is evaluated, red-boxing the Profile screen.
 * Everywhere else it falls back through platform APIs and finally to enabled
 * when the state cannot be determined. Failures never throw.
 */
export async function readNotificationsEnabled(): Promise<boolean> {
  if (Constants.appOwnership === 'expo') {
    return true;
  }
  try {
    const Notifications =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy require keeps Expo Go from evaluating the crashing module at import time
      require('expo-notifications') as NotificationPermissionsModule;
    const settings = await Notifications.getPermissionsAsync();
    return settings.granted;
  } catch {
    try {
      if (typeof globalThis.Notification !== 'undefined') {
        return globalThis.Notification.permission === 'granted';
      }
    } catch {
      // fall through to default
    }
    return true;
  }
}
