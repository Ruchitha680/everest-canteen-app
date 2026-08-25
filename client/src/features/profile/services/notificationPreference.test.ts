import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

import { readNotificationsEnabled } from './notificationPreference';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
}));

jest.mock('expo-constants', () => ({
  appOwnership: null as string | null,
}));

const mockGetPermissions = Notifications.getPermissionsAsync as jest.Mock;

function setAppOwnership(value: string | null): void {
  (Constants as { appOwnership: string | null }).appOwnership = value;
}

describe('notificationPreference', () => {
  beforeEach(() => {
    mockGetPermissions.mockReset();
    setAppOwnership(null);
    delete (globalThis as { Notification?: unknown }).Notification;
  });

  it('reflects a granted device permission', async () => {
    mockGetPermissions.mockResolvedValue({ granted: true });

    await expect(readNotificationsEnabled()).resolves.toBe(true);
  });

  it('reflects a denied device permission', async () => {
    mockGetPermissions.mockResolvedValue({ granted: false });

    await expect(readNotificationsEnabled()).resolves.toBe(false);
  });

  it('falls back to the web Notification API when native lookup fails', async () => {
    mockGetPermissions.mockRejectedValue(new Error('no native module'));
    (globalThis as { Notification?: unknown }).Notification = {
      permission: 'granted',
    };

    await expect(readNotificationsEnabled()).resolves.toBe(true);
  });

  it('falls back to disabled when the web permission is denied', async () => {
    mockGetPermissions.mockRejectedValue(new Error('no native module'));
    (globalThis as { Notification?: unknown }).Notification = {
      permission: 'denied',
    };

    await expect(readNotificationsEnabled()).resolves.toBe(false);
  });

  it('defaults to enabled when every lookup is unavailable', async () => {
    mockGetPermissions.mockRejectedValue(new Error('no native module'));

    await expect(readNotificationsEnabled()).resolves.toBe(true);
  });

  it('skips the native lookup entirely inside Expo Go', async () => {
    setAppOwnership('expo');

    await expect(readNotificationsEnabled()).resolves.toBe(true);
    expect(mockGetPermissions).not.toHaveBeenCalled();
  });
});
