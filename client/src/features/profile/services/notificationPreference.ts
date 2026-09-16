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
 * Reads the live web notification permission.
 *
 * When the origin already has a decided permission, we call
 * `Notification.requestPermission()` as a fresh-read probe: it resolves with
 * the browser's *current* verdict WITHOUT showing a prompt once the decision
 * is made. This catches changes made in the site-settings menu (chrome://
 * settings) that some browsers do not push into an already-open tab, so the
 * returned value is never a stale page-cached snapshot.
 *
 * When the decision is not yet made, requestPermission would open a prompt,
 * so we read the passive Permissions API state instead and treat an
 * undetermined ('prompt') verdict as disabled rather than triggering a
 * surprise permission request.
 */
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
    } catch {
      // Fall through to the classic Notification API below.
    }
  }
  if (typeof globalThis.Notification !== 'undefined') {
    return globalThis.Notification.permission === 'granted';
  }
  return true;
}

/**
 * Reads the device notification permission state.
 * - Android consults the native FCM SDK (`@react-native-firebase/messaging`
 *   hasPermission), which reflects the POST_NOTIFICATIONS verdict.
 * - Web reads the live browser permission (Permissions API, falling back to
 *   the Notification API snapshot).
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

  // AUTHORIZED — only treat the explicit grant as enabled.
  if (status === 1) {
    return true;
  }
  // DENIED or NOT_DETERMINED — the prompt was refused or never answered, so
  // notifications must not be treated as enabled.
  return false;
}

/**
 * Effective notification state = the real device/browser permission. The OS /
 * browser permission is the single source of truth for what the Profile
 * toggle shows, so notifications-settings changes made outside the app (the
 * OS Settings or a browser's site-settings menu) are always reflected here.
 * The stored in-app toggle no longer overrides a live permission grant: after
 * the user has decided, the shown status matches what the OS/browser actually
 * allows. Server-side delivery gating stays driven by the explicit in-app
 * toggle (see setNotificationPreference), independent of this display state.
 */
async function computeEffectivePreference(): Promise<boolean> {
  return readNotificationsEnabled();
}

/**
 * Composite read of the user's notification preference: the real device /
 * browser permission (see computeEffectivePreference).
 */
export async function readNotificationPreference(): Promise<boolean> {
  const effective = await computeEffectivePreference();
  cachedPreference = effective;
  return effective;
}

/**
 * Re-derives the effective preference from the current device/browser
 * permission, updating the in-memory cache and notifying listeners when the
 * value changed. This lets the Profile toggle reflect notification-settings
 * changes made outside the app (the OS Settings or a browser's site-settings
 * menu) as soon as the app comes back to the foreground — including a device
 * permission grant that overrides a previously stored OFF.
 */
export async function refreshNotificationPreference(): Promise<void> {
  const effective = await computeEffectivePreference();
  if (cachedPreference !== effective) {
    cachedPreference = effective;
    listeners.forEach((listener) => listener(effective));
  }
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
  // Persist the choice explicitly (including "false"): removing the key was
  // falling back to the device permission on the next launch, which silently
  // re-enabled notifications the user had switched off.
  await AsyncStorage.setItem(PREFERENCE_STORAGE_KEY, String(enabled)).catch(
    () => {},
  );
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
    // Read the real OS verdict first: on a permanently-decided permission
    // (granted, or refused with "don't ask again" / OEM-fixed) the core
    // PermissionsAndroid.request can report the wrong answer, so only the
    // native FCM SDK's hasPermission is trusted there. A NOT_DETERMINED
    // verdict still falls through to the core request, which is the only path
    // that can actually show the OS dialog.
    if (hasNativeFirebaseMessaging()) {
      try {
        const { getMessaging } =
          await import('@react-native-firebase/messaging');
        const status = await getMessaging().hasPermission();
        if (status === 1) {
          return true;
        }
        if (status !== -1) {
          return false;
        }
      } catch {
        // Fall through to the core request below.
      }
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

/**
 * Ensures notifications can reach the user before a consequential action
 * (placing an order / raising a ticket). Prompts once when the platform has
 * not decided yet; already-decided platforms resolve without a prompt so a
 * denial is never re-shown and callers can redirect to settings instead.
 */
export async function ensureNotificationsForAction(): Promise<ActionNotificationState> {
  const granted = await requestNotificationPermission();
  return granted ? 'granted' : 'denied';
}

type WebPermissionStatus = {
  state: string;
  addEventListener?: (event: 'change', handler: () => void) => void;
  removeEventListener?: (event: 'change', handler: () => void) => void;
};

/**
 * Subscribes to live notifications-permission changes in the browser so the
 * toggle reflects an edit made in the site-settings menu immediately — even
 * while the app tab is already open — instead of waiting for a visibility /
 * focus event. Chrome propagates these changes through the Permissions API and
 * fires `change` on the queried PermissionStatus. No-op on non-web platforms
 * or when the Permissions API is unavailable. Returns a cleanup function.
 */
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
