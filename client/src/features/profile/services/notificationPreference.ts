interface NotificationPermissionsModule {
  getPermissionsAsync: () => Promise<{ granted: boolean }>;
}

/**
 * Display-only read of the device notification permission state. Falls back
 * through platform APIs and finally to enabled when the state cannot be
 * determined. Storage/permission failures never throw. The native module is
 * required lazily: importing expo-notifications eagerly crashes Expo Go
 * (Android remote-push support was removed there), which must not take the
 * whole Profile screen down.
 */
export async function readNotificationsEnabled(): Promise<boolean> {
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
