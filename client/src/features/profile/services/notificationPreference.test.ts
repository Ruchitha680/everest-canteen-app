import { Platform } from 'react-native';

import {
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

    it('defaults to enabled while the OS has not decided yet', async () => {
      const reader: DevicePermissionReader = () => Promise.resolve(-1);

      await expect(readNotificationsEnabled(reader)).resolves.toBe(true);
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
});
