import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, NativeModules, Platform } from 'react-native';

import {
  consumeNotificationSettingsTrip,
  ensureNotificationsForAction,
  isDeviceTokenRegistrationAllowed,
  markNotificationSettingsTrip,
  openNotificationSettings,
  readNotificationChoice,
  readNotificationPreference,
  readNotificationsEnabled,
  refreshNotificationPreference,
  setNotificationPreference,
  subscribeNotificationsEnabled,
  watchWebNotificationPermissionChanges,
  writeNotificationChoice,
} from './notificationPreference';
import type { DevicePermissionReader } from './notificationPreference';

const originalOS = Platform.OS;

describe('notificationPreference', () => {
  beforeEach(() => {
    Platform.OS = originalOS;
    delete (globalThis as { Notification?: unknown }).Notification;
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  describe('android permission reader', () => {
    beforeEach(() => {
      Platform.OS = 'android';
    });

    it('reflects a granted device permission', async () => {
      const reader: DevicePermissionReader = () => Promise.resolve(1);

      await expect(readNotificationsEnabled(reader)).resolves.toBe(true);
    });

    it('reflects a denied device permission', async () => {
      const reader: DevicePermissionReader = () => Promise.resolve(0);

      await expect(readNotificationsEnabled(reader)).resolves.toBe(false);
    });

    it('reports disabled while the OS has not decided yet', async () => {
      const reader: DevicePermissionReader = () => Promise.resolve(-1);

      await expect(readNotificationsEnabled(reader)).resolves.toBe(false);
    });

    it('falls back safely when the native lookup fails', async () => {
      const reader: DevicePermissionReader = () =>
        Promise.reject(new Error('no native module'));

      await expect(readNotificationsEnabled(reader)).resolves.toBe(true);
    });
  });

  describe('non-android fallbacks', () => {
    it('reads the web Notification API when available', async () => {
      Platform.OS = 'web';
      (globalThis as { Notification?: unknown }).Notification = {
        permission: 'granted',
        requestPermission: jest.fn(async () => 'granted'),
      };

      await expect(readNotificationsEnabled()).resolves.toBe(true);
    });

    it('reflects a denied web permission', async () => {
      Platform.OS = 'web';
      (globalThis as { Notification?: unknown }).Notification = {
        permission: 'denied',
        requestPermission: jest.fn(async () => 'denied'),
      };

      await expect(readNotificationsEnabled()).resolves.toBe(false);
    });

    it('never prompts while reading an undecided browser permission', async () => {
      Platform.OS = 'web';

      const requestPermission = jest.fn(async () => 'granted');
      (globalThis as { Notification?: unknown }).Notification = {
        permission: 'default',
        requestPermission,
      };

      await expect(readNotificationsEnabled()).resolves.toBe(false);
      expect(requestPermission).not.toHaveBeenCalled();
    });

    it('reads the browser permission without prompting', async () => {
      Platform.OS = 'web';

      const requestPermission = jest.fn(async () => 'granted');
      (globalThis as { Notification?: unknown }).Notification = {
        permission: 'granted',
        requestPermission,
      };

      await expect(readNotificationsEnabled()).resolves.toBe(true);
      expect(requestPermission).not.toHaveBeenCalled();
    });

    it('defaults to enabled when every lookup is unavailable', async () => {
      await expect(readNotificationsEnabled()).resolves.toBe(true);
    });
  });

  describe('notification preference persistence & sync', () => {
    let permission = 'granted';

    beforeEach(() => {
      Platform.OS = 'web';
      permission = 'granted';
      (globalThis as { Notification?: unknown }).Notification = {
        get permission() {
          return permission;
        },
        requestPermission: jest.fn(async () => permission),
      };
    });

    afterEach(async () => {
      await AsyncStorage.clear();
    });

    it('persists the OFF choice as a stored false', async () => {
      await setNotificationPreference(false);

      await expect(
        AsyncStorage.getItem('profile.notifications-enabled.v1'),
      ).resolves.toBe('false');
    });

    it('persists the ON choice as a stored true', async () => {
      await setNotificationPreference(true);

      await expect(
        AsyncStorage.getItem('profile.notifications-enabled.v1'),
      ).resolves.toBe('true');
    });

    it('a live granted permission overrides a stored false during reverse-sync', async () => {
      await AsyncStorage.setItem('profile.notifications-enabled.v1', 'false');

      await expect(readNotificationPreference()).resolves.toBe(true);
    });

    it('defaults to On when nothing was saved and the permission is granted', async () => {
      await expect(readNotificationPreference()).resolves.toBe(true);
    });

    it('flips to OFF when the device/browser permission is revoked even if the toggle was On', async () => {
      await AsyncStorage.setItem('profile.notifications-enabled.v1', 'true');
      await refreshNotificationPreference();
      await expect(readNotificationPreference()).resolves.toBe(true);

      permission = 'denied';

      await refreshNotificationPreference();
      await expect(readNotificationPreference()).resolves.toBe(false);
    });

    it('notifies listeners only when the refreshed effective value changes', async () => {
      await readNotificationPreference();
      const listener = jest.fn();
      const unsubscribe = subscribeNotificationsEnabled(listener);

      await refreshNotificationPreference();
      expect(listener).not.toHaveBeenCalled();

      permission = 'denied';
      await refreshNotificationPreference();
      expect(listener).toHaveBeenCalledWith(false);

      unsubscribe();
    });
  });

  describe('explicit toggle choice storage', () => {
    beforeEach(() => {
      Platform.OS = 'android';
    });

    afterEach(async () => {
      await AsyncStorage.clear();
    });

    it('reports no choice until the user toggles', async () => {
      await expect(readNotificationChoice()).resolves.toBeNull();
    });

    it('ignores a choice saved under the old key', async () => {
      await AsyncStorage.setItem('profile.notifications-choice.v3', 'false');

      await expect(readNotificationChoice()).resolves.toBeNull();
    });

    it('round-trips an opt-out so a live permission cannot mask it', async () => {
      await writeNotificationChoice(false);

      await expect(readNotificationChoice()).resolves.toBe(false);
      await expect(
        AsyncStorage.getItem('profile.notifications-choice.v4'),
      ).resolves.toBe('false');
    });

    it('round-trips an opt-in', async () => {
      await writeNotificationChoice(true);

      await expect(readNotificationChoice()).resolves.toBe(true);
    });

    it('keeps the choice separate from the effective preference', async () => {
      await setNotificationPreference(false);
      await writeNotificationChoice(true);

      await expect(readNotificationChoice()).resolves.toBe(true);
      await expect(
        AsyncStorage.getItem('profile.notifications-enabled.v1'),
      ).resolves.toBe('false');
    });
  });

  describe('web live permissions (Permissions API)', () => {
    const navigatorDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      'navigator',
    );

    function stubNavigatorPermissions(
      query?: () => Promise<{ state: string }>,
    ): void {
      Object.defineProperty(globalThis, 'navigator', {
        value: { permissions: query ? { query } : undefined },
        configurable: true,
      });
    }

    function restoreNavigator(): void {
      if (navigatorDescriptor) {
        Object.defineProperty(globalThis, 'navigator', navigatorDescriptor);
      } else {
        delete (globalThis as { navigator?: unknown }).navigator;
      }
    }

    beforeEach(() => {
      Platform.OS = 'web';
      (globalThis as { Notification?: unknown }).Notification = {
        permission: 'default',
      };
    });

    afterEach(() => {
      restoreNavigator();
      Platform.OS = originalOS;
    });

    it('uses the Permissions API query when the permission is undecided', async () => {
      const query = jest.fn().mockResolvedValue({ state: 'denied' });
      stubNavigatorPermissions(query as () => Promise<{ state: string }>);

      await expect(readNotificationsEnabled()).resolves.toBe(false);
      expect(query).toHaveBeenCalledWith({ name: 'notifications' });
    });

    it('treats an undetermined web permission as disabled', async () => {
      const query = jest.fn().mockResolvedValue({ state: 'prompt' });
      stubNavigatorPermissions(query as () => Promise<{ state: string }>);

      await expect(readNotificationsEnabled()).resolves.toBe(false);
    });

    it('refreshes to OFF when the site-settings permission is revoked live', async () => {
      const changeListeners: Array<() => void> = [];
      const status = {
        state: 'granted',
        addEventListener: (event: 'change', handler: () => void) => {
          if (event === 'change') {
            changeListeners.push(handler);
          }
        },
        removeEventListener: (event: 'change', handler: () => void) => {
          if (event === 'change') {
            const index = changeListeners.indexOf(handler);
            if (index >= 0) {
              changeListeners.splice(index, 1);
            }
          }
        },
      };
      const query = jest
        .fn()
        .mockImplementation(() => Promise.resolve({ ...status }));
      stubNavigatorPermissions(query as () => Promise<{ state: string }>);

      await setNotificationPreference(true);
      await readNotificationPreference();
      const listener = jest.fn();
      const unsubscribe = subscribeNotificationsEnabled(listener);

      (status as { state: string }).state = 'denied';
      changeListeners.forEach((handler) => handler());

      await refreshNotificationPreference();
      await Promise.resolve();

      expect(listener).toHaveBeenCalledWith(false);

      unsubscribe();
    });

    it('watches web permission changes and cleans up its subscription', async () => {
      const changeListeners: Array<() => void> = [];
      const status = {
        state: 'granted',
        addEventListener: (event: 'change', handler: () => void) => {
          if (event === 'change') {
            changeListeners.push(handler);
          }
        },
        removeEventListener: (event: 'change', handler: () => void) => {
          if (event === 'change') {
            const index = changeListeners.indexOf(handler);
            if (index >= 0) {
              changeListeners.splice(index, 1);
            }
          }
        },
      };
      const query = jest.fn().mockResolvedValue(status);
      stubNavigatorPermissions(query as () => Promise<{ state: string }>);

      const stop = watchWebNotificationPermissionChanges();
      await Promise.resolve();

      expect(query).toHaveBeenCalledWith({ name: 'notifications' });
      expect(changeListeners.length).toBe(1);

      stop();
      expect(changeListeners.length).toBe(0);
    });
  });

  describe('notification settings trip marker', () => {
    afterEach(async () => {
      await AsyncStorage.clear();
    });

    it('reports no trip when nothing was marked', async () => {
      await expect(consumeNotificationSettingsTrip()).resolves.toBe(false);
    });

    it('reports a freshly marked trip and consumes it exactly once', async () => {
      await markNotificationSettingsTrip();

      await expect(consumeNotificationSettingsTrip()).resolves.toBe(true);
      await expect(consumeNotificationSettingsTrip()).resolves.toBe(false);
    });

    it('ignores a trip older than the return window', async () => {
      const nowSpy = jest.spyOn(Date, 'now');
      nowSpy.mockReturnValue(1_000);
      await markNotificationSettingsTrip();
      nowSpy.mockReturnValue(1_000 + 11 * 60 * 1000);

      await expect(consumeNotificationSettingsTrip()).resolves.toBe(false);
      nowSpy.mockRestore();
    });

    it('ignores a corrupt marker', async () => {
      await AsyncStorage.setItem(
        'profile.notification-settings-trip.v1',
        'not-a-timestamp',
      );

      await expect(consumeNotificationSettingsTrip()).resolves.toBe(false);
    });
  });

  describe('openNotificationSettings', () => {
    let openSettings: jest.SpyInstance;

    beforeEach(() => {
      openSettings = jest
        .spyOn(Linking, 'openSettings')
        .mockResolvedValue(undefined);
      delete (NativeModules as { AppNotificationSettings?: unknown })
        .AppNotificationSettings;
    });

    afterEach(() => {
      delete (NativeModules as { AppNotificationSettings?: unknown })
        .AppNotificationSettings;
      openSettings.mockRestore();
      Platform.OS = originalOS;
    });

    it('uses the bundled native module on android so back returns to the app', async () => {
      Platform.OS = 'android';
      const openAppNotificationSettings = jest.fn().mockResolvedValue(true);
      (
        NativeModules as { AppNotificationSettings?: unknown }
      ).AppNotificationSettings = { openAppNotificationSettings };

      await openNotificationSettings();

      expect(openAppNotificationSettings).toHaveBeenCalledTimes(1);
      expect(openSettings).not.toHaveBeenCalled();
    });

    it('falls back to Linking when the native module is absent', async () => {
      Platform.OS = 'android';

      await openNotificationSettings();

      expect(openSettings).toHaveBeenCalledTimes(1);
    });

    it('falls back to Linking when the native module reports no activity', async () => {
      Platform.OS = 'android';
      (
        NativeModules as { AppNotificationSettings?: unknown }
      ).AppNotificationSettings = {
        openAppNotificationSettings: jest.fn().mockResolvedValue(false),
      };

      await openNotificationSettings();

      expect(openSettings).toHaveBeenCalledTimes(1);
    });

    it('falls back to Linking when the native module throws', async () => {
      Platform.OS = 'android';
      (
        NativeModules as { AppNotificationSettings?: unknown }
      ).AppNotificationSettings = {
        openAppNotificationSettings: jest
          .fn()
          .mockRejectedValue(new Error('no activity')),
      };

      await expect(openNotificationSettings()).resolves.toBeUndefined();
      expect(openSettings).toHaveBeenCalledTimes(1);
    });

    it('never calls the android-only native module on other platforms', async () => {
      Platform.OS = 'web';
      const openAppNotificationSettings = jest.fn().mockResolvedValue(true);
      (
        NativeModules as { AppNotificationSettings?: unknown }
      ).AppNotificationSettings = { openAppNotificationSettings };

      await openNotificationSettings();

      expect(openAppNotificationSettings).not.toHaveBeenCalled();
      expect(openSettings).toHaveBeenCalledTimes(1);
    });
  });

  describe('device token registration policy', () => {
    const AUTHORIZED = 1;
    const NOT_DETERMINED = -1;
    const DENIED = 0;

    it('skips registration after an explicit opt-out', () => {
      expect(isDeviceTokenRegistrationAllowed(false, AUTHORIZED)).toBe(false);
      expect(isDeviceTokenRegistrationAllowed(false, NOT_DETERMINED)).toBe(
        false,
      );
    });

    it('skips registration unless the device permission is granted', () => {
      expect(isDeviceTokenRegistrationAllowed(null, DENIED)).toBe(false);
      expect(isDeviceTokenRegistrationAllowed(null, NOT_DETERMINED)).toBe(
        false,
      );
      expect(isDeviceTokenRegistrationAllowed(true, DENIED)).toBe(false);
    });

    it('registers only once the device permission is granted', () => {
      expect(isDeviceTokenRegistrationAllowed(null, AUTHORIZED)).toBe(true);
      expect(isDeviceTokenRegistrationAllowed(true, AUTHORIZED)).toBe(true);
    });

    it('registers when the native status cannot be read', () => {
      expect(isDeviceTokenRegistrationAllowed(null, null)).toBe(true);
    });
  });

  describe('ensureNotificationsForAction', () => {
    describe('on web', () => {
      beforeEach(() => {
        Platform.OS = 'web';
      });

      afterEach(() => {
        Platform.OS = originalOS;
        delete (globalThis as { Notification?: unknown }).Notification;
      });

      it('is granted when the browser already allows notifications', async () => {
        (globalThis as { Notification?: unknown }).Notification = {
          permission: 'granted',
        };

        await expect(ensureNotificationsForAction()).resolves.toBe('granted');
      });

      it('is denied when the browser already blocks notifications', async () => {
        (globalThis as { Notification?: unknown }).Notification = {
          permission: 'denied',
        };

        await expect(ensureNotificationsForAction()).resolves.toBe('denied');
      });

      it('prompts once for an undecided browser and maps an allow to granted', async () => {
        (globalThis as { Notification?: unknown }).Notification = {
          permission: 'default',
          requestPermission: jest.fn().mockResolvedValue('granted'),
        };

        await expect(ensureNotificationsForAction()).resolves.toBe('granted');
      });

      it('maps a block after prompting to denied', async () => {
        (globalThis as { Notification?: unknown }).Notification = {
          permission: 'default',
          requestPermission: jest.fn().mockResolvedValue('denied'),
        };

        await expect(ensureNotificationsForAction()).resolves.toBe('denied');
      });
    });

    describe('on non-web platforms', () => {
      it('defaults to granted when there is no Notification API', async () => {
        Platform.OS = 'ios';

        await expect(ensureNotificationsForAction()).resolves.toBe('granted');
      });
    });
  });
});
