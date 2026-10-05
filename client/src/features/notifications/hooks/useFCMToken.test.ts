import { act, createElement } from 'react';
import renderer from 'react-test-renderer';
import { PermissionsAndroid, Platform } from 'react-native';
import { getToken } from 'firebase/messaging';

import {
  enableWebNotifications,
  requestDeviceNotificationPermission,
  requestWebNotificationPermission,
  useFCMToken,
} from './useFCMToken';

jest.mock('../../../services/firebase/firebase', () => ({
  hasNativeFirebaseMessaging: jest.fn(),
}));

jest.mock('../services/fcmTokenService', () => ({
  registerFCMToken: jest.fn(() => Promise.resolve({ ok: true })),
  rememberPushToken: jest.fn(),
}));

jest.mock('../../auth/services/sessionService', () => ({
  updateSessionFcmToken: jest.fn(() => Promise.resolve()),
}));

let mockSessionState: {
  isAuthenticated: boolean;
  uid: string | null;
  idToken: string;
} = { isAuthenticated: true, uid: 'customer-1', idToken: 'id-token-customer' };

// Stable across renders, matching SessionContext's `useCallback([])`. A fresh
// function each render would re-run the effect and mask the identity guard.
const mockGetIdToken = async (): Promise<string> => mockSessionState.idToken;

jest.mock('../../auth/context/SessionContext', () => ({
  useSession: () => ({
    isAuthenticated: mockSessionState.isAuthenticated,
    uid: mockSessionState.uid,
    getIdToken: mockGetIdToken,
  }),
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

describe('useFCMToken', () => {
  function Harness(): null {
    useFCMToken();
    return null;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'web';
    setupServiceWorker();
    setNotificationPermission('granted');
    process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY =
      'vapid-key-needed-by-registration';
    (getToken as jest.Mock).mockResolvedValue('sw-token');
    mockSessionState = {
      isAuthenticated: true,
      uid: 'customer-1',
      idToken: 'id-token-customer',
    };
  });

  afterEach(() => {
    Platform.OS = originalOS;
    Reflect.deleteProperty(globalThis, 'Notification');
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  async function flush(): Promise<void> {
    // Registration crosses several `await import(...)` boundaries before it
    // reaches the backend, so microtask draining alone is not enough.
    await act(async () => {
      for (let i = 0; i < 5; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    });
  }

  async function mount(): Promise<renderer.ReactTestRenderer> {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(createElement(Harness));
    });
    await flush();
    return tree;
  }

  async function switchAccount(
    tree: renderer.ReactTestRenderer,
    uid: string,
    idToken: string,
  ): Promise<void> {
    mockSessionState = { isAuthenticated: true, uid, idToken };
    await act(async () => {
      tree.update(createElement(Harness));
    });
    await flush();
  }

  /**
   * Registration runs through `await import(...)`, which Jest's VM rejects
   * without --experimental-vm-modules. That failure is exactly the case worth
   * pinning down: it used to be discarded, so a Chef who never ended up with a
   * token left no trace anywhere.
   */
  function registrationAttempts(uid: string): unknown[][] {
    return warnSpy.mock.calls.filter((call) =>
      String(call[0]).includes(`push token for uid ${uid}`),
    );
  }

  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest.spyOn(console, 'warn').mockImplementation();
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('reports the failure to register a token instead of discarding it', async () => {
    await mount();

    expect(registrationAttempts('customer-1')).toHaveLength(1);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('[FCM] could not register a push token'),
      expect.anything(),
    );
  });

  it('does not attempt registration while signed out', async () => {
    mockSessionState = { isAuthenticated: false, uid: null, idToken: '' };

    await mount();

    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('retries registration when the signed-in account changes to a Chef', async () => {
    const tree = await mount();
    expect(registrationAttempts('customer-1')).toHaveLength(1);

    // isAuthenticated stays true across the swap. Keying the effect on that
    // boolean alone left the previous account's token cached, so the Chef was
    // never registered and every Chef push went nowhere.
    await switchAccount(tree, 'chef-1', 'id-token-chef');

    expect(registrationAttempts('chef-1')).toHaveLength(1);
  });

  it('does not retry when the same account re-renders', async () => {
    const tree = await mount();
    expect(registrationAttempts('customer-1')).toHaveLength(1);

    await act(async () => {
      tree.update(createElement(Harness));
    });
    await flush();

    expect(registrationAttempts('customer-1')).toHaveLength(1);
  });
});
