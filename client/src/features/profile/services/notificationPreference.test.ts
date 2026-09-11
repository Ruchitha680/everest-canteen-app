import { Platform } from 'react-native';

import {
  getNotificationsEnabledSync,
  readNotificationsEnabled,
  type DevicePermissionReader,
} from './notificationPreference';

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
      };

      await expect(readNotificationsEnabled()).resolves.toBe(true);
    });

    it('reflects a denied web permission', async () => {
      Platform.OS = 'web';
      (globalThis as { Notification?: unknown }).Notification = {
        permission: 'denied',
      };

      await expect(readNotificationsEnabled()).resolves.toBe(false);
    });

    it('defaults to enabled when every lookup is unavailable', async () => {
      await expect(readNotificationsEnabled()).resolves.toBe(true);
    });
  });

  describe('getNotificationsEnabledSync', () => {
    it('reports enabled on Android before any preference is stored', () => {
      Platform.OS = 'android';

      expect(getNotificationsEnabledSync()).toBe(true);
    });

    it('reports disabled on iOS before any preference is stored', () => {
      Platform.OS = 'ios';

      expect(getNotificationsEnabledSync()).toBe(false);
    });

    it('reads the web Notification permission when granted', () => {
      Platform.OS = 'web';
      (globalThis as { Notification?: unknown }).Notification = {
        permission: 'granted',
      };

      expect(getNotificationsEnabledSync()).toBe(true);
    });
  });
});
