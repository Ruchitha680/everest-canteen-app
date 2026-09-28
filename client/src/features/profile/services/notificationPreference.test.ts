import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import {
  ensureNotificationsForAction,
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

    it('uses the fresh-read probe to catch a changed but not-yet-cached verdict', async () => {
      Platform.OS = 'web';

      (globalThis as { Notification?: unknown }).Notification = {
        permission: 'granted',
        requestPermission: jest.fn(async () => 'denied'),
      };

      await expect(readNotificationsEnabled()).resolves.toBe(false);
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

    it('round-trips an opt-out so a live permission cannot mask it', async () => {
      await writeNotificationChoice(false);

      await expect(readNotificationChoice()).resolves.toBe(false);
      await expect(
        AsyncStorage.getItem('profile.notifications-choice.v1'),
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
