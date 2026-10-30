import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, NativeModules, Platform } from 'react-native';
import { hasNativeFirebaseMessaging } from '../../../services/firebase/firebase';

const PREFERENCE_STORAGE_KEY = 'profile.notifications-enabled.v1';
const CHOICE_STORAGE_KEY = 'profile.notifications-choice.v3';
const SETTINGS_TRIP_STORAGE_KEY = 'profile.notification-settings-trip.v1';
const LAUNCH_PROMPT_STORAGE_KEY = 'profile.notifications-launch-prompt.v1';
const SETTINGS_TRIP_TTL_MS = 10 * 60 * 1000;

const NOTIFICATION_NOT_DETERMINED = -1;
const NOTIFICATION_DENIED = 0;
const NOTIFICATION_AUTHORIZED = 1;
const NOTIFICATION_PROVISIONAL = 2;
const NOTIFICATION_EPHEMERAL = 3;

type Listener = (enabled: boolean) => void;

let devicePermissionRequested = false;

/**
 * The OS permission dialog pauses and resumes the host activity. Requesting on
 * every resume therefore re-opens the dialog forever, which used to make the
 * app blink and then crash. This latch is memory-only: it stops even a late
 * resume from prompting twice while the app is running.
 */
let launchPromptAttempted = false;

let cachedPreference: boolean | null =
  typeof Notification !== 'undefined' && Notification.permission === 'granted'
    ? true
    : null;
const listeners = new Set<Listener>();

export type DevicePermissionReader = () => Promise<number | null>;

export async function readDeviceNotificationStatus(): Promise<number | null> {
  if (Platform.OS !== 'android') {
    return null;
  }
  return readFCMAndroidPermission();
}

async function readFCMAndroidPermission(): Promise<number | null> {
  if (!hasNativeFirebaseMessaging()) {
    return null;
  }
  const { getMessaging } =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
  return getMessaging().hasPermission();
}

async function readWebNotificationPermission(): Promise<boolean> {
  const permission: string = globalThis.Notification?.permission ?? 'default';
  if (permission === 'granted' || permission === 'denied') {
    return permission === 'granted';
  }
  const navigator = globalThis.navigator as
    | {
        permissions?: {
          query?: (descriptor: { name: string }) => Promise<{ state: string }>;
        };
      }
    | undefined;
  if (navigator?.permissions?.query) {
    try {
      const status = await navigator.permissions.query({
        name: 'notifications',
      });
      return status.state === 'granted';
    } catch {
      // Permissions API is not implemented everywhere; fall back to the
      // permission we were handed by the notification layer.
    }
  }
  return permission === 'granted';
}

export async function readNotificationsEnabled(
  readPermission: DevicePermissionReader = () =>
    Platform.OS === 'android'
      ? readFCMAndroidPermission()
      : Promise.resolve(null),
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return readWebNotificationPermission();
  }

  const status = await readPermission().catch(() => null);

  if (status === null) {
    if (typeof globalThis.Notification !== 'undefined') {
      return globalThis.Notification.permission === 'granted';
    }
    return true;
  }

  if (status === NOTIFICATION_AUTHORIZED) {
    return true;
  }

  return false;
}

async function computeEffectivePreference(): Promise<boolean> {
  return readNotificationsEnabled();
}

export async function readNotificationPreference(): Promise<boolean> {
  const effective = await computeEffectivePreference();
  cachedPreference = effective;
  return effective;
}

export async function refreshNotificationPreference(): Promise<void> {
  const effective = await computeEffectivePreference();
  if (cachedPreference !== effective) {
    cachedPreference = effective;
    listeners.forEach((listener) => listener(effective));
  }
}

export async function setNotificationPreference(
  enabled: boolean,
): Promise<void> {
  cachedPreference = enabled;
  listeners.forEach((listener) => listener(enabled));

  await AsyncStorage.setItem(PREFERENCE_STORAGE_KEY, String(enabled)).catch(
    () => {},
  );
}

export function getNotificationsEnabledSync(): boolean {
  if (cachedPreference !== null) {
    return cachedPreference;
  }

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

export async function readNotificationChoice(): Promise<boolean | null> {
  const raw = await AsyncStorage.getItem(CHOICE_STORAGE_KEY).catch(() => null);
  if (raw === null) {
    return null;
  }
  return raw === 'true';
}

export async function writeNotificationChoice(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(CHOICE_STORAGE_KEY, String(enabled)).catch(
    () => {},
  );
}

/**
 * Claims the single Android launch prompt. Returns true at most once per
 * install (and at most once per app process) so the OS dialog cannot be
 * re-opened by the pause/resume the dialog itself triggers.
 */
export async function claimAndroidNotificationLaunchPrompt(): Promise<boolean> {
  if (Platform.OS !== 'android' || launchPromptAttempted) {
    return false;
  }
  launchPromptAttempted = true;

  const alreadyPrompted = await AsyncStorage.getItem(
    LAUNCH_PROMPT_STORAGE_KEY,
  ).catch(() => null);
  if (alreadyPrompted !== null) {
    return false;
  }

  // Never override an explicit "off" choice the user already made.
  if ((await readNotificationChoice()) === false) {
    return false;
  }

  await AsyncStorage.setItem(LAUNCH_PROMPT_STORAGE_KEY, '1').catch(() => {});
  return true;
}

export async function markNotificationSettingsTrip(): Promise<void> {
  await AsyncStorage.setItem(
    SETTINGS_TRIP_STORAGE_KEY,
    String(Date.now()),
  ).catch(() => {});
}

export async function openNotificationSettings(): Promise<void> {
  if (Platform.OS === 'android') {
    const native = (
      NativeModules as {
        AppNotificationSettings?: {
          openAppNotificationSettings?: () => Promise<boolean>;
        };
      }
    ).AppNotificationSettings;
    if (typeof native?.openAppNotificationSettings === 'function') {
      try {
        if (await native.openAppNotificationSettings()) {
          return;
        }
      } catch {
        // The in-app settings page is optional; Linking below opens the
        // system settings instead.
      }
    }
  }
  await Linking.openSettings().catch(() => undefined);
}

export async function consumeNotificationSettingsTrip(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(SETTINGS_TRIP_STORAGE_KEY).catch(
    () => null,
  );
  if (raw === null) {
    return false;
  }
  await AsyncStorage.removeItem(SETTINGS_TRIP_STORAGE_KEY).catch(() => {});
  const startedAt = Number(raw);
  if (!Number.isFinite(startedAt)) {
    return false;
  }
  return Date.now() - startedAt < SETTINGS_TRIP_TTL_MS;
}

void AsyncStorage.getItem(PREFERENCE_STORAGE_KEY)
  .then((raw) => {
    if (raw !== null) {
      cachedPreference = raw === 'true';
    }
  })
  .catch(() => {});

export type AndroidPermissionRequester = () => Promise<
  'granted' | 'denied' | 'never_ask_again' | null
>;

export function isNotificationStatusGranted(status: number): boolean {
  return (
    status === NOTIFICATION_AUTHORIZED ||
    status === NOTIFICATION_PROVISIONAL ||
    status === NOTIFICATION_EPHEMERAL
  );
}

export function isNotificationStatusDenied(status: number): boolean {
  return status === NOTIFICATION_DENIED;
}

export function isNotificationStatusUndecided(status: number): boolean {
  return status === NOTIFICATION_NOT_DETERMINED;
}

export function isDeviceTokenRegistrationAllowed(
  choice: boolean | null,
  status: number | null,
): boolean {
  if (choice === false) {
    return false;
  }
  if (status === null) {
    return true;
  }
  return isNotificationStatusGranted(status);
}

export async function resolveAndroidNotificationRequest(
  readStatus: (() => Promise<number>) | null,
  request: AndroidPermissionRequester,
  resolveCurrent: () => Promise<boolean>,
): Promise<boolean> {
  if (readStatus) {
    try {
      const status = await readStatus();
      if (isNotificationStatusGranted(status)) {
        return true;
      }
      if (isNotificationStatusDenied(status)) {
        return false;
      }
      if (!isNotificationStatusUndecided(status)) {
        return false;
      }
    } catch {
      // Reading the OS notification status failed; resolveCurrent() re-reads
      // it through the permission layer below.
    }
  }
  if (devicePermissionRequested) {
    return resolveCurrent();
  }
  devicePermissionRequested = true;
  const result = await request();
  if (result === 'granted') {
    return true;
  }
  return resolveCurrent();
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    if (!hasNativeFirebaseMessaging()) {
      return resolveAndroidNotificationRequest(
        null,
        async () => {
          const { requestDeviceNotificationPermission } =
            await import('../../../features/notifications/hooks/useFCMToken');
          return requestDeviceNotificationPermission();
        },
        () => readNotificationsEnabled(),
      );
    }
    const { getMessaging } = await import('@react-native-firebase/messaging');
    const { requestDeviceNotificationPermission } =
      await import('../../../features/notifications/hooks/useFCMToken');
    return resolveAndroidNotificationRequest(
      () => getMessaging().hasPermission(),
      requestDeviceNotificationPermission,
      () => readNotificationsEnabled(),
    );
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

export type ActionNotificationState = 'granted' | 'denied';

export function resetNotificationPermissionLatch(): void {
  devicePermissionRequested = false;
  launchPromptAttempted = false;
}

export async function ensureNotificationsForAction(): Promise<ActionNotificationState> {
  const granted = await requestNotificationPermission();
  return granted ? 'granted' : 'denied';
}

type WebPermissionStatus = {
  state: string;
  addEventListener?: (event: 'change', handler: () => void) => void;
  removeEventListener?: (event: 'change', handler: () => void) => void;
};

export function watchWebNotificationPermissionChanges(): () => void {
  const navigator = globalThis.navigator as
    | {
        permissions?: {
          query?: (descriptor: {
            name: string;
          }) => Promise<WebPermissionStatus>;
        };
      }
    | undefined;
  if (Platform.OS !== 'web' || !navigator?.permissions?.query) {
    return () => {};
  }

  let status: WebPermissionStatus | null = null;
  let cancelled = false;
  const onChange = () => {
    void refreshNotificationPreference();
  };

  navigator.permissions
    .query({ name: 'notifications' })
    .then((resolved) => {
      if (cancelled) {
        return;
      }
      status = resolved;
      resolved.addEventListener?.('change', onChange);
    })
    .catch(() => {});

  return () => {
    cancelled = true;
    status?.removeEventListener?.('change', onChange);
  };
}
