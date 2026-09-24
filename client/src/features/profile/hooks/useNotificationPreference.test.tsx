import { act } from 'react';
import { AppState, Linking, Platform, Pressable } from 'react-native';
import renderer from 'react-test-renderer';

import {
  getNotificationsEnabledSync,
  readNotificationsEnabled,
  refreshNotificationPreference,
  requestNotificationPermission,
  setNotificationPreference,
  subscribeNotificationsEnabled,
} from '../services/notificationPreference';
import { setNotificationsEnabled as persistNotificationsEnabled } from '../services/profileService';
import { useNotificationPreference } from './useNotificationPreference';

jest.mock('../services/profileService', () => ({
  setNotificationsEnabled: jest.fn(async () => undefined),
}));

jest.mock('../services/notificationPreference', () => {
  let enabled = false;
  const listeners = new Set();
  return {
    readNotificationPreference: jest.fn(async () => enabled),
    getNotificationsEnabledSync: jest.fn(() => enabled),
    readNotificationsEnabled: jest.fn(async () => enabled),
    refreshNotificationPreference: jest.fn(async () => undefined),
    requestNotificationPermission: jest.fn(async () => false),
    setNotificationPreference: jest.fn(async (value: boolean) => {
      enabled = value;
      (listeners as Set<(value: boolean) => void>).forEach((listener) =>
        listener(value),
      );
    }),
    subscribeNotificationsEnabled: jest.fn(
      (listener: (value: boolean) => void) => {
        (listeners as Set<(value: boolean) => void>).add(listener);
        return () => {
          (listeners as Set<(value: boolean) => void>).delete(listener);
        };
      },
    ),
  };
});

const mockRequest = requestNotificationPermission as jest.Mock;
const mockSet = setNotificationPreference as unknown as jest.Mock;
const mockSubscribe = subscribeNotificationsEnabled as jest.Mock;
const mockPersist = persistNotificationsEnabled as unknown as jest.Mock;
const mockReadNotificationsEnabled = readNotificationsEnabled as jest.Mock;
const mockRefresh = refreshNotificationPreference as jest.Mock;
let mockAppStateAddEventListener: jest.SpyInstance;
let mockOpenSettings: jest.SpyInstance;

const mockGetIdToken: jest.Mock<Promise<string | null>, []> = jest.fn(
  async () => 'token-1',
);

function mockAppStateAndSettings(): void {
  mockAppStateAddEventListener = jest
    .spyOn(AppState, 'addEventListener')
    .mockReturnValue({ remove: jest.fn() } as never);
  mockOpenSettings = jest
    .spyOn(Linking, 'openSettings')
    .mockResolvedValue(undefined);
}

function restoreAppStateAndSettings(): void {
  mockAppStateAddEventListener?.mockRestore();
  mockOpenSettings?.mockRestore();
}

function HookProbe({ onValue }: { onValue: (enabled: boolean) => void }) {
  const { enabled, setEnabled } = useNotificationPreference(mockGetIdToken);
  onValue(enabled);
  return (
    <>
      <Pressable
        testID="set-on"
        onPress={() => {
          void setEnabled(true);
        }}
      >
        set
      </Pressable>
      <Pressable
        testID="set-off"
        onPress={() => {
          void setEnabled(false);
        }}
      >
        set
      </Pressable>
    </>
  );
}

describe('useNotificationPreference', () => {
  beforeEach(() => {
    mockAppStateAndSettings();
    mockRequest.mockReset().mockResolvedValue(true);
    mockSet.mockReset().mockResolvedValue(undefined);
    mockSubscribe.mockClear();
    mockPersist.mockReset().mockResolvedValue(undefined);
    mockGetIdToken.mockReset().mockResolvedValue('token-1');
    mockRefresh.mockReset().mockResolvedValue(undefined);
    mockAppStateAddEventListener.mockReturnValue({ remove: jest.fn() });
    mockOpenSettings.mockResolvedValue(undefined);
    (getNotificationsEnabledSync as jest.Mock).mockClear();
  });

  afterEach(() => {
    restoreAppStateAndSettings();
  });

  it('starts from the cached preference so the toggle does not flip on mount', async () => {
    (getNotificationsEnabledSync as jest.Mock).mockReturnValue(true);
    const states: boolean[] = [];
    let tree!: renderer.ReactTestRenderer;

    await act(async () => {
      tree = renderer.create(<HookProbe onValue={(v) => states.push(v)} />);
    });

    expect(tree.root.findByProps({ testID: 'set-on' })).toBeTruthy();
    expect(states[0]).toBe(true);
  });

  it('requests permission and persists locally and server-side when toggled on', async () => {
    const states: boolean[] = [];
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<HookProbe onValue={(v) => states.push(v)} />);
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'set-on' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockSet).toHaveBeenCalledWith(true);
    expect(mockPersist).toHaveBeenCalledWith(true, 'token-1');
  });

  it('does not enable when the permission request is denied', async () => {
    mockRequest.mockResolvedValue(false);
    const states: boolean[] = [];
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<HookProbe onValue={(v) => states.push(v)} />);
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'set-on' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockSet).not.toHaveBeenCalled();
    expect(mockPersist).not.toHaveBeenCalled();
    // Remains off (initial state).
    expect(states[states.length - 1]).toBe(false);
  });

  it('skips the server call when no auth token is available', async () => {
    mockGetIdToken.mockResolvedValue(null);
    const states: boolean[] = [];
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<HookProbe onValue={(v) => states.push(v)} />);
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'set-on' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockSet).toHaveBeenCalledWith(true);
    expect(mockPersist).not.toHaveBeenCalled();
  });
});

describe('useNotificationPreference on Android (device settings sync)', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    mockAppStateAndSettings();
    (Platform as { OS: string }).OS = 'android';
    mockRequest.mockReset().mockResolvedValue(true);
    mockSet.mockReset().mockResolvedValue(undefined);
    mockPersist.mockReset().mockResolvedValue(undefined);
    mockRefresh.mockReset().mockResolvedValue(undefined);
    mockAppStateAddEventListener.mockReturnValue({ remove: jest.fn() });
    mockOpenSettings.mockResolvedValue(undefined);
    mockGetIdToken.mockReset().mockResolvedValue('token-1');
    (getNotificationsEnabledSync as jest.Mock).mockClear();
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalOS;
    restoreAppStateAndSettings();
  });

  it('opens device settings when the toggle is turned off', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<HookProbe onValue={() => undefined} />);
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'set-off' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockSet).toHaveBeenCalledWith(false);
    expect(mockPersist).toHaveBeenCalledWith(false, 'token-1');
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('mirrors a device re-grant to the server delivery gate', async () => {
    await act(async () => {
      renderer.create(<HookProbe onValue={() => undefined} />);
    });

    const listener = mockSubscribe.mock.calls[0]?.[0] as (
      value: boolean,
    ) => void;
    expect(listener).toBeDefined();

    await act(async () => {
      listener(true);
      await Promise.resolve();
    });

    expect(mockPersist).toHaveBeenCalledWith(true, 'token-1');
  });

  it('resamples the preference when the app returns to the foreground', async () => {
    jest.useFakeTimers();
    await act(async () => {
      renderer.create(<HookProbe onValue={() => undefined} />);
    });

    const onAppStateChange = mockAppStateAddEventListener.mock.calls[0]?.[1];
    expect(onAppStateChange).toBeDefined();

    await act(async () => {
      onAppStateChange('active');
      await Promise.resolve();
    });

    expect(mockRefresh).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(300);
      await Promise.resolve();
    });

    expect(mockRefresh).toHaveBeenCalledTimes(2);
    jest.useRealTimers();
  });
});

interface FakeEventTarget {
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
  emit: (type: string) => void;
}

function makeFakeEventTarget(): FakeEventTarget {
  const listeners = new Map<string, Set<() => void>>();
  return {
    addEventListener: (type, listener) => {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }
      listeners.get(type)?.add(listener);
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener);
    },
    emit: (type) => {
      listeners.get(type)?.forEach((listener) => listener());
    },
  };
}

describe('useNotificationPreference on web (browser permission sync)', () => {
  const originalOS = Platform.OS;
  const originalDocument = Object.getOwnPropertyDescriptor(
    globalThis,
    'document',
  );
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  let fakeDocument: FakeEventTarget & { visibilityState: string };
  let fakeWindow: FakeEventTarget;

  beforeEach(() => {
    fakeDocument = {
      ...makeFakeEventTarget(),
      visibilityState: 'visible',
    };
    fakeWindow = makeFakeEventTarget();
    (Platform as { OS: string }).OS = 'web';
    Object.defineProperty(globalThis, 'document', {
      value: fakeDocument,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: fakeWindow,
      configurable: true,
    });
    mockRequest.mockReset().mockResolvedValue(true);
    mockSet.mockReset().mockResolvedValue(undefined);
    mockPersist.mockReset().mockResolvedValue(undefined);
    mockGetIdToken.mockReset().mockResolvedValue('token-1');
  });

  afterEach(() => {
    (Platform as { OS: string }).OS = originalOS;
    if (originalDocument) {
      Object.defineProperty(globalThis, 'document', originalDocument);
    } else {
      delete (globalThis as unknown as Record<string, unknown>).document;
    }
    if (originalWindow) {
      Object.defineProperty(globalThis, 'window', originalWindow);
    } else {
      delete (globalThis as unknown as Record<string, unknown>).window;
    }
  });

  async function renderWeb(): Promise<renderer.ReactTestRenderer> {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<HookProbe onValue={() => undefined} />);
    });
    return tree;
  }

  async function flushMicrotasks(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  it('enables the preference when the browser permission is granted on focus', async () => {
    (getNotificationsEnabledSync as jest.Mock).mockReturnValue(false);
    mockSet.mockClear().mockResolvedValue(undefined);
    mockPersist.mockClear().mockResolvedValue(undefined);
    mockReadNotificationsEnabled.mockResolvedValue(true);

    await renderWeb();

    await act(async () => {
      fakeWindow.emit('focus');
      await flushMicrotasks();
    });

    expect(mockSet).toHaveBeenCalledWith(true);
    expect(mockPersist).toHaveBeenCalledWith(true, 'token-1');
  });

  it('disables the preference when the browser permission is revoked on visibility', async () => {
    (getNotificationsEnabledSync as jest.Mock).mockReturnValue(true);
    mockSet.mockClear().mockResolvedValue(undefined);
    mockPersist.mockClear().mockResolvedValue(undefined);
    mockReadNotificationsEnabled.mockResolvedValue(false);

    await renderWeb();

    await act(async () => {
      fakeDocument.visibilityState = 'visible';
      fakeDocument.emit('visibilitychange');
      await flushMicrotasks();
    });

    expect(mockSet).toHaveBeenCalledWith(false);
    expect(mockPersist).toHaveBeenCalledWith(false, 'token-1');
  });

  it('does nothing when the browser permission matches the current preference', async () => {
    (getNotificationsEnabledSync as jest.Mock).mockReturnValue(false);
    mockSet.mockClear();
    mockPersist.mockClear();
    mockReadNotificationsEnabled.mockResolvedValue(false);

    await renderWeb();

    await act(async () => {
      fakeWindow.emit('focus');
      await flushMicrotasks();
    });

    expect(mockSet).not.toHaveBeenCalled();
    expect(mockPersist).not.toHaveBeenCalled();
  });

  it('ignores visibility changes while the tab is hidden', async () => {
    (getNotificationsEnabledSync as jest.Mock).mockReturnValue(false);
    mockSet.mockClear();
    mockPersist.mockClear();
    mockReadNotificationsEnabled.mockResolvedValue(true);

    await renderWeb();

    await act(async () => {
      fakeDocument.visibilityState = 'hidden';
      fakeDocument.emit('visibilitychange');
      await flushMicrotasks();
    });

    expect(mockSet).not.toHaveBeenCalled();
  });
});
