import { PermissionsAndroid, Platform } from 'react-native';

import { requestDeviceNotificationPermission } from './useFCMToken';

jest.mock('../../../services/firebase/firebase', () => ({
  hasNativeFirebaseMessaging: jest.fn(),
}));

const requestPermissionSpy = jest
  .spyOn(PermissionsAndroid, 'request')
  .mockResolvedValue('granted');

const originalOS = Platform.OS;

describe('requestDeviceNotificationPermission', () => {
  beforeEach(() => {
    Platform.OS = originalOS;
    requestPermissionSpy.mockReset();
    requestPermissionSpy.mockResolvedValue('granted');
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('requests POST_NOTIFICATIONS on Android and reports the grant', async () => {
    Platform.OS = 'android';

    await expect(requestDeviceNotificationPermission()).resolves.toBe(
      'granted',
    );

    expect(requestPermissionSpy).toHaveBeenCalledWith(
      'android.permission.POST_NOTIFICATIONS',
    );
  });

  it('requests POST_NOTIFICATIONS even when the native FCM SDK is absent', async () => {
    Platform.OS = 'android';
    requestPermissionSpy.mockResolvedValue('denied');

    await expect(requestDeviceNotificationPermission()).resolves.toBe('denied');

    expect(requestPermissionSpy).toHaveBeenCalledWith(
      'android.permission.POST_NOTIFICATIONS',
    );
  });

  it('skips the prompt on non-Android platforms', async () => {
    Platform.OS = 'web';

    await expect(requestDeviceNotificationPermission()).resolves.toBeNull();

    expect(requestPermissionSpy).not.toHaveBeenCalled();
  });

  it('exposes a permanent denial', async () => {
    Platform.OS = 'android';
    requestPermissionSpy.mockResolvedValue('never_ask_again');

    await expect(requestDeviceNotificationPermission()).resolves.toBe(
      'never_ask_again',
    );
  });

  it('never throws when the permission request fails', async () => {
    Platform.OS = 'android';
    requestPermissionSpy.mockRejectedValue(new Error('permission rejected'));

    await expect(requestDeviceNotificationPermission()).resolves.toBeNull();
  });
});
