import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { hasNativeFirebaseMessaging } from '../../../services/firebase/firebase';

const PREFERENCE_STORAGE_KEY = 'profile.notifications-enabled.v1';
const CHOICE_STORAGE_KEY = 'profile.notifications-choice.v1';

type Listener = (enabled: boolean) => void;

let cachedPreference: boolean | null =
  typeof Notification !== 'undefined' && Notification.permission === 'granted'
    ? true
    : null;
const listeners = new Set<Listener>();

export type DevicePermissionReader = () => Promise<number | null>;

async function readFCMAndroidPermission(): Promise<number | null> {
  if (!hasNativeFirebaseMessaging()) {
    return null;
  }
  const { getMessaging } = await import('@react-native-firebase/messaging');
  return getMessaging().hasPermission();
}

async function readWebNotificationPermission(): Promise<boolean> {
  if (typeof globalThis.Notification !== 'undefined') {
    const current = globalThis.Notification.permission;
    if (current === 'granted' || current === 'denied') {
      const probe = await globalThis.Notification.requestPermission();
      return probe === 'granted';
    }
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
    } catch {}
  }
  if (typeof globalThis.Notification !== 'undefined') {
    return globalThis.Notification.permission === 'granted';
  }
  return true;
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

  if (status === 1) {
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

void AsyncStorage.getItem(PREFERENCE_STORAGE_KEY)
  .then((raw) => {
    if (raw !== null) {
      cachedPreference = raw === 'true';
    }
  })
  .catch(() => {});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    if (hasNativeFirebaseMessaging()) {
      try {
        const { getMessaging } =
          await import('@react-native-firebase/messaging');
        const status = await getMessaging().hasPermission();
        if (status === 1) {
          return true;
        }
        if (status !== -1 && status !== 0) {
          return false;
        }
      } catch {}
    }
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

export type ActionNotificationState = 'granted' | 'denied';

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
