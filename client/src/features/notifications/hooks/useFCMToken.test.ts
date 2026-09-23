import { PermissionsAndroid, Platform } from 'react-native';

import {
  enableWebNotifications,
  requestDeviceNotificationPermission,
  requestWebNotificationPermission,
} from './useFCMToken';

jest.mock('../../../services/firebase/firebase', () => ({
  hasNativeFirebaseMessaging: jest.fn(),
}));

jest.mock('firebase/messaging', () => ({
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(() => Promise.resolve('sw-token')),
  deleteToken: jest.fn(() => Promise.resolve()),
  isSupported: jest.fn(() => Promise.resolve(true)),
}));

jest.mock('firebase/app', () => ({
  getApp: jest.fn(() => ({})),
  getApps: jest.fn(() => [{}]),
}));

const requestPermissionSpy = jest
  .spyOn(PermissionsAndroid, 'request')
  .mockResolvedValue('granted');

const originalOS = Platform.OS;

function setNotificationPermission(
  permission: 'granted' | 'denied' | 'default',
): void {
  Object.defineProperty(globalThis, 'Notification', {
    configurable: true,
    value: {
      permission,
      requestPermission: jest.fn(() => Promise.resolve(permission)),
    },
  });
}

function setupServiceWorker(): void {
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      register: jest.fn(() =>
        Promise.resolve({ waiting: null, installing: null, update: jest.fn() }),
      ),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      ready: Promise.resolve({}),
    },
  });
}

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

describe('web notification permission helpers', () => {
  beforeEach(() => {
    Platform.OS = 'web';
    setupServiceWorker();
  });

  afterEach(() => {
    Platform.OS = originalOS;
    Reflect.deleteProperty(globalThis, 'Notification');
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('reports true when permission was already granted', async () => {
    setNotificationPermission('granted');

    await expect(requestWebNotificationPermission()).resolves.toBe(true);
  });

  it('reports false when permission was denied', async () => {
    setNotificationPermission('denied');

    await expect(requestWebNotificationPermission()).resolves.toBe(false);
  });

  it('never resolves true when there is no Notification API', async () => {
    Reflect.deleteProperty(globalThis, 'Notification');

    await expect(requestWebNotificationPermission()).resolves.toBe(false);
  });

  it('enableWebNotifications is a no-op on native platforms', async () => {
    Platform.OS = 'android';
    Reflect.deleteProperty(globalThis, 'Notification');

    const granted = await enableWebNotifications(() =>
      Promise.resolve('id-token'),
    );

    expect(granted).toBe(false);
  });

  it('enableWebNotifications declines when permission is denied', async () => {
    setNotificationPermission('denied');

    const granted = await enableWebNotifications(() =>
      Promise.resolve('id-token'),
    );

    expect(granted).toBe(false);
  });

  it('enableWebNotifications registers the token after a granted permission', async () => {
    setNotificationPermission('granted');
    process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY =
      'vapid-key-needed-by-registration';

    const granted = await enableWebNotifications(() =>
      Promise.resolve('id-token'),
    );

    expect(granted).toBe(true);
  });
});
