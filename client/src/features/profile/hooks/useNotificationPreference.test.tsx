import { act } from 'react';
import { AppState, Platform, Pressable } from 'react-native';
import renderer from 'react-test-renderer';
import * as Linking from 'expo-linking';

import {
  getNotificationsEnabledSync,
  refreshNotificationPreference,
  requestNotificationPermission,
  setNotificationPreference,
  subscribeNotificationsEnabled,
  watchWebNotificationPermissionChanges,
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
    refreshNotificationPreference: jest.fn(async () => undefined),
    getNotificationsEnabledSync: jest.fn(() => enabled),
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
    watchWebNotificationPermissionChanges: jest.fn(() => () => undefined),
  };
});

jest.mock('expo-linking', () => ({
  openSettings: jest.fn(async () => true),
}));

const mockRequest = requestNotificationPermission as jest.Mock;
const mockRefresh = refreshNotificationPreference as jest.Mock;
const mockSet = setNotificationPreference as unknown as jest.Mock;
const mockSubscribe = subscribeNotificationsEnabled as jest.Mock;
const mockWatchWeb = watchWebNotificationPermissionChanges as jest.Mock;
const mockPersist = persistNotificationsEnabled as unknown as jest.Mock;
const mockLinking = Linking as unknown as { openSettings: jest.Mock };

const mockGetIdToken: jest.Mock<Promise<string | null>, []> = jest.fn(
  async () => 'token-1',
);

function HookProbe({
  onValue,
  onResult,
}: {
  onValue: (enabled: boolean) => void;
  onResult?: (applied: boolean) => void;
}) {
  const { enabled, setEnabled } = useNotificationPreference(mockGetIdToken);
  onValue(enabled);
  return (
    <Pressable
      testID="set-on"
      onPress={() => {
        void setEnabled(true).then((applied) => onResult?.(applied));
      }}
    >
      set
    </Pressable>
  );
}

describe('useNotificationPreference', () => {
  beforeEach(() => {
    mockRequest.mockReset().mockResolvedValue(true);
    mockRefresh.mockReset().mockResolvedValue(undefined);
    mockSet.mockReset().mockResolvedValue(undefined);
    mockSubscribe.mockClear();
    mockWatchWeb.mockReset().mockReturnValue(() => undefined);
    mockPersist.mockReset().mockResolvedValue(undefined);
    mockGetIdToken.mockReset().mockResolvedValue('token-1');
    mockLinking.openSettings.mockReset().mockResolvedValue(true);
    (getNotificationsEnabledSync as jest.Mock).mockClear();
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

  it('resolves true when the permission is granted and the preference is applied', async () => {
    const results: boolean[] = [];
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <HookProbe
          onValue={() => {}}
          onResult={(applied) => results.push(applied)}
        />,
      );
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'set-on' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockSet).toHaveBeenCalledWith(true);
    expect(results[results.length - 1]).toBe(true);
  });

  it('resolves false when the permission request is denied', async () => {
    mockRequest.mockResolvedValue(false);
    const results: boolean[] = [];
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <HookProbe
          onValue={() => {}}
          onResult={(applied) => results.push(applied)}
        />,
      );
    });

    await act(async () => {
      tree.root.findByProps({ testID: 'set-on' }).props.onPress();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockSet).not.toHaveBeenCalled();
    expect(results[results.length - 1]).toBe(false);
  });

  it('re-syncs the preference when the app returns to the foreground', async () => {
    let handler: ((state: string) => void) | undefined;
    const appStateSpy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation(((event: string, cb: (state: string) => void) => {
        if (event === 'change') {
          handler = cb;
        }
        return { remove: jest.fn() };
      }) as unknown as typeof AppState.addEventListener);

    await act(async () => {
      renderer.create(<HookProbe onValue={() => {}} />);
    });

    await act(async () => {
      handler?.('active');
      await Promise.resolve();
    });

    expect(mockRefresh).toHaveBeenCalledTimes(1);

    appStateSpy.mockRestore();
  });

  it('re-syncs on window focus when running on the web', async () => {
    const originalOS = Platform.OS;
    const originalWindow = (globalThis as { window?: unknown }).window;
    const addEventListenerSpy = jest.fn();
    const removeEventListenerSpy = jest.fn();
    const appStateSpy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((() => ({
        remove: jest.fn(),
      })) as unknown as typeof AppState.addEventListener);
    (globalThis as { window?: unknown }).window = {
      addEventListener: addEventListenerSpy,
      removeEventListener: removeEventListenerSpy,
    };
    Platform.OS = 'web';

    try {
      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(<HookProbe onValue={() => {}} />);
      });

      expect(mockWatchWeb).toHaveBeenCalledTimes(1);

      const focusHandler = addEventListenerSpy.mock.calls.find(
        ([event]) => event === 'focus',
      )?.[1] as (() => void) | undefined;
      expect(focusHandler).toBeDefined();

      await act(async () => {
        focusHandler?.();
        await Promise.resolve();
      });
      expect(mockRefresh).toHaveBeenCalledTimes(1);

      await act(async () => {
        tree.unmount();
      });
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'focus',
        focusHandler,
      );
    } finally {
      Platform.OS = originalOS;
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
      appStateSpy.mockRestore();
    }
  });

  it('re-syncs on visibilitychange when the document becomes visible', async () => {
    const originalOS = Platform.OS;
    const addEventListenerSpy = jest.fn();
    const removeEventListenerSpy = jest.fn();
    const appStateSpy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((() => ({
        remove: jest.fn(),
      })) as unknown as typeof AppState.addEventListener);
    const docSpy = jest
      .spyOn(document, 'addEventListener')
      .mockImplementation(((...args: unknown[]) => {
        addEventListenerSpy(...args);
      }) as typeof document.addEventListener);
    const docRemoveSpy = jest
      .spyOn(document, 'removeEventListener')
      .mockImplementation(((...args: unknown[]) => {
        removeEventListenerSpy(...args);
      }) as typeof document.removeEventListener);
    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      configurable: true,
      writable: true,
    });
    Platform.OS = 'web';

    try {
      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(<HookProbe onValue={() => {}} />);
      });

      const visHandler = addEventListenerSpy.mock.calls.find(
        ([event]: [string]) => event === 'visibilitychange',
      )?.[1] as (() => void) | undefined;
      expect(visHandler).toBeDefined();

      await act(async () => {
        visHandler?.();
        await Promise.resolve();
      });
      expect(mockRefresh).toHaveBeenCalledTimes(1);

      await act(async () => {
        tree.unmount();
      });
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        'visibilitychange',
        visHandler,
      );
    } finally {
      Platform.OS = originalOS;
      docSpy.mockRestore();
      docRemoveSpy.mockRestore();
      appStateSpy.mockRestore();
    }
  });

  it('fires an immediate resync and a delayed resample on focus', async () => {
    jest.useFakeTimers();
    const originalOS = Platform.OS;
    const originalWindow = (globalThis as { window?: unknown }).window;
    const addEventListenerSpy = jest.fn();
    const appStateSpy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((() => ({
        remove: jest.fn(),
      })) as unknown as typeof AppState.addEventListener);
    (globalThis as { window?: unknown }).window = {
      addEventListener: addEventListenerSpy,
      removeEventListener: jest.fn(),
    };
    Platform.OS = 'web';

    try {
      await act(async () => {
        renderer.create(<HookProbe onValue={() => {}} />);
      });

      const focusHandler = addEventListenerSpy.mock.calls.find(
        ([event]) => event === 'focus',
      )?.[1] as (() => void) | undefined;

      await act(async () => {
        focusHandler?.();
      });
      // Immediate resync.
      expect(mockRefresh).toHaveBeenCalledTimes(1);

      await act(async () => {
        jest.advanceTimersByTime(350);
      });
      // Delayed resample fires.
      expect(mockRefresh).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
      Platform.OS = originalOS;
      if (originalWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = originalWindow;
      }
      appStateSpy.mockRestore();
    }
  });

  it('opens device settings so the OS switch can be flipped when toggling off on Android', async () => {
    const originalOS = Platform.OS;
    Platform.OS = 'android';

    function OffProbe() {
      const { enabled, setEnabled } = useNotificationPreference(mockGetIdToken);
      return (
        <Pressable
          testID="set-off"
          onPress={() => {
            void setEnabled(false);
          }}
        >
          off {enabled ? 'ON' : 'OFF'}
        </Pressable>
      );
    }

    try {
      let tree!: renderer.ReactTestRenderer;
      await act(async () => {
        tree = renderer.create(<OffProbe />);
      });

      await act(async () => {
        tree.root.findByProps({ testID: 'set-off' }).props.onPress();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mockSet).toHaveBeenCalledWith(false);
      expect(mockLinking.openSettings).toHaveBeenCalledTimes(1);
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('mirrors a reverse-synced device re-grant to the server gate on Android', async () => {
    const originalOS = Platform.OS;
    Platform.OS = 'android';

    try {
      await act(async () => {
        renderer.create(<HookProbe onValue={() => {}} />);
      });

      // The listener fires when refreshNotificationPreference re-derives the
      // effective state (e.g. the user re-enabled notifications in the OS
      // settings after an in-app OFF). The device grant should revive the
      // server-side delivery gate so the backend actually sends pushes again.
      const listener = mockSubscribe.mock.calls[0]?.[0] as
        ((value: boolean) => void) | undefined;
      expect(listener).toBeDefined();

      await act(async () => {
        listener?.(true);
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mockPersist).toHaveBeenCalledWith(true, 'token-1');
    } finally {
      Platform.OS = originalOS;
    }
  });
});
