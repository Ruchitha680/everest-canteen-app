import { act } from 'react';
import { AppState, Linking, Platform, Pressable } from 'react-native';
import renderer from 'react-test-renderer';

import {
  getNotificationsEnabledSync,
  markNotificationSettingsTrip,
  openNotificationSettings,
  readNotificationChoice,
  readNotificationsEnabled,
  requestNotificationPermission,
  setNotificationPreference,
  subscribeNotificationsEnabled,
  writeNotificationChoice,
} from '../services/notificationPreference';
import { setNotificationsEnabled as persistNotificationsEnabled } from '../services/profileService';
import { useNotificationPreference } from './useNotificationPreference';

jest.mock('../services/profileService', () => ({
  setNotificationsEnabled: jest.fn(async () => undefined),
}));

jest.mock('../services/notificationPreference', () => {
  let enabled = false;
  const listeners = new Set();
  const emit = (value: boolean) => {
    enabled = value;
    (listeners as Set<(value: boolean) => void>).forEach((listener) =>
      listener(value),
    );
  };
  return {
    readNotificationPreference: jest.fn(async () => enabled),
    getNotificationsEnabledSync: jest.fn(() => enabled),
    readNotificationsEnabled: jest.fn(async () => false),
    readNotificationChoice: jest.fn(async () => null),
    writeNotificationChoice: jest.fn(async () => undefined),
    markNotificationSettingsTrip: jest.fn(async () => undefined),
    openNotificationSettings: jest.fn(async () => undefined),
    consumeNotificationSettingsTrip: jest.fn(async () => false),
    setNotificationPreference: jest.fn(async (value: boolean) => {
      emit(value);
    }),
    subscribeNotificationsEnabled: jest.fn(
      (listener: (value: boolean) => void) => {
        (listeners as Set<(value: boolean) => void>).add(listener);
        return () => {
          (listeners as Set<(value: boolean) => void>).delete(listener);
        };
      },
    ),
    requestNotificationPermission: jest.fn(async () => false),
    refreshNotificationPreference: jest.fn(async () => undefined),
  };
});

const mockRequest = requestNotificationPermission as jest.Mock;
const mockSet = setNotificationPreference as unknown as jest.Mock;
const mockSubscribe = subscribeNotificationsEnabled as jest.Mock;
const mockPersist = persistNotificationsEnabled as unknown as jest.Mock;
const mockReadNotificationsEnabled = readNotificationsEnabled as jest.Mock;
const mockReadChoice = readNotificationChoice as jest.Mock;
const mockWriteChoice = writeNotificationChoice as unknown as jest.Mock;
const mockMarkSettingsTrip = markNotificationSettingsTrip as jest.Mock;
const mockOpenNotificationSettings = openNotificationSettings as jest.Mock;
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
  mockOpenNotificationSettings.mockImplementation(async () => {
    await Linking.openSettings();
  });
}

function restoreAppStateAndSettings(): void {
  mockAppStateAddEventListener?.mockRestore();
  mockOpenSettings?.mockRestore();
}

function HookProbe({
  onValue,
  onOptedOut,
}: {
  onValue: (enabled: boolean) => void;
  onOptedOut?: (optedOut: boolean) => void;
}) {
  const { enabled, optedOut, setEnabled } =
    useNotificationPreference(mockGetIdToken);
  onValue(enabled);
  onOptedOut?.(optedOut);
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

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

let mounted: renderer.ReactTestRenderer | null = null;

/** Renders the hook and lets the mount-time device sample settle. */
async function renderProbe(
  onValue: (enabled: boolean) => void = () => undefined,
  onOptedOut?: (optedOut: boolean) => void,
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <HookProbe onValue={onValue} onOptedOut={onOptedOut} />,
    );
    await flush();
  });
  mounted = tree;
  return tree;
}

async function unmountProbe(): Promise<void> {
  if (!mounted) {
    return;
  }
  const tree = mounted;
  mounted = null;
  await act(async () => {
    tree.unmount();
    await flush();
  });
}

async function press(
  tree: renderer.ReactTestRenderer,
  testID: 'set-on' | 'set-off',
): Promise<void> {
  await act(async () => {
    tree.root.findByProps({ testID }).props.onPress();
    await flush();
  });
}

/** Fires the AppState listener the hook registered for platform resumes. */
async function resumeFromBackground(): Promise<void> {
  const calls = mockAppStateAddEventListener.mock.calls;
  const handler = calls[calls.length - 1]?.[1] as
    ((state: string) => void) | undefined;
  await act(async () => {
    handler?.('active');
    jest.advanceTimersByTime(300);
    await flush();
  });
}

function resetMocks(devicePermission: boolean, choice: boolean | null): void {
  mockAppStateAndSettings();
  mockRequest.mockClear().mockResolvedValue(true);
  // Cleared, never reset: the store mocks keep the behaviour of the fake store
  // they were built with.
  mockSet.mockClear();
  mockSubscribe.mockClear();
  mockPersist.mockClear();
  mockWriteChoice.mockClear();
  mockMarkSettingsTrip.mockClear();
  mockReadNotificationsEnabled.mockClear().mockResolvedValue(devicePermission);
  mockReadChoice.mockClear().mockResolvedValue(choice);
  mockGetIdToken.mockClear().mockResolvedValue('token-1');
  mockAppStateAddEventListener.mockReturnValue({ remove: jest.fn() });
  mockOpenSettings.mockResolvedValue(undefined);
  mockOpenNotificationSettings.mockClear();
  (getNotificationsEnabledSync as jest.Mock).mockClear();
}

/** Puts the fake preference store in a known state before a test renders. */
async function primePreferenceStore(value: boolean): Promise<void> {
  await setNotificationPreference(value);
  mockSet.mockClear();
  (getNotificationsEnabledSync as jest.Mock).mockClear();
}

describe('useNotificationPreference', () => {
  beforeEach(async () => {
    jest.useRealTimers();
    resetMocks(false, null);
    await primePreferenceStore(false);
  });

  afterEach(async () => {
    await unmountProbe();
    restoreAppStateAndSettings();
  });

  it('starts from the cached preference so the toggle does not flip on mount', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(true);
    await primePreferenceStore(true);
    const states: boolean[] = [];

    await renderProbe((value) => states.push(value));

    expect(states[0]).toBe(true);
    expect(states[states.length - 1]).toBe(true);
  });

  it('requests permission and persists locally and server-side when toggled on', async () => {
    const tree = await renderProbe();

    await press(tree, 'set-on');

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockSet).toHaveBeenCalledWith(true);
    expect(mockWriteChoice).toHaveBeenCalledWith(true);
    expect(mockPersist).toHaveBeenCalledWith(true, 'token-1');
  });

  it('does not enable when the permission request is denied', async () => {
    mockRequest.mockResolvedValue(false);
    const states: boolean[] = [];
    const tree = await renderProbe((value) => states.push(value));

    await press(tree, 'set-on');

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockSet).not.toHaveBeenCalled();
    expect(mockPersist).not.toHaveBeenCalled();
    // Remains off (initial state).
    expect(states[states.length - 1]).toBe(false);
  });

  it('skips the server call when no auth token is available', async () => {
    mockGetIdToken.mockResolvedValue(null);
    const tree = await renderProbe();

    await press(tree, 'set-on');

    expect(mockSet).toHaveBeenCalledWith(true);
    expect(mockPersist).not.toHaveBeenCalled();
  });
});

describe('useNotificationPreference on Android (device settings sync)', () => {
  const originalOS = Platform.OS;

  beforeEach(async () => {
    jest.useFakeTimers();
    (Platform as { OS: string }).OS = 'android';
    resetMocks(true, null);
    await primePreferenceStore(false);
  });

  afterEach(async () => {
    await unmountProbe();
    jest.useRealTimers();
    (Platform as { OS: string }).OS = originalOS;
    restoreAppStateAndSettings();
  });

  it('opens device settings without turning the toggle off when tapped', async () => {
    const states: boolean[] = [];
    const tree = await renderProbe((value) => states.push(value));

    await press(tree, 'set-off');

    expect(mockOpenNotificationSettings).toHaveBeenCalledTimes(1);
    expect(states[states.length - 1]).toBe(true);
    expect(mockSet).not.toHaveBeenCalledWith(false);
    expect(mockWriteChoice).not.toHaveBeenCalledWith(false);
    expect(mockPersist).not.toHaveBeenCalledWith(false, 'token-1');
  });

  it('marks the settings trip so a return lands on the profile screen', async () => {
    const tree = await renderProbe();

    await press(tree, 'set-off');

    expect(mockMarkSettingsTrip).toHaveBeenCalledTimes(1);
  });

  it('syncs the toggle off only after the user revokes the permission in device settings', async () => {
    const states: boolean[] = [];
    const tree = await renderProbe((value) => states.push(value));
    await press(tree, 'set-off');
    mockSet.mockClear();
    mockPersist.mockClear();
    mockReadNotificationsEnabled.mockResolvedValue(false);

    await resumeFromBackground();

    expect(states[states.length - 1]).toBe(false);
    expect(mockSet).toHaveBeenCalledWith(false);
    expect(mockWriteChoice).toHaveBeenCalledWith(false);
    expect(mockPersist).toHaveBeenCalledWith(false, 'token-1');
  });

  it('mirrors a granted permission to the server gate on mount', async () => {
    await renderProbe();

    expect(mockPersist).toHaveBeenCalledWith(true, 'token-1');
  });

  it('keeps the toggle off across later resumes once the permission is revoked', async () => {
    const states: boolean[] = [];
    await renderProbe((value) => states.push(value));
    mockReadNotificationsEnabled.mockResolvedValue(false);
    await resumeFromBackground();
    mockSet.mockClear();
    mockPersist.mockClear();

    await resumeFromBackground();

    expect(states[states.length - 1]).toBe(false);
    expect(mockSet).not.toHaveBeenCalled();
    expect(mockPersist).not.toHaveBeenCalled();
  });

  it('does not let a later resume re-enable the account-wide gate turned off by a revoke', async () => {
    await renderProbe();
    mockReadNotificationsEnabled.mockResolvedValue(false);
    await resumeFromBackground();
    mockPersist.mockClear();

    await resumeFromBackground();
    await resumeFromBackground();

    expect(mockPersist).not.toHaveBeenCalledWith(true, 'token-1');
  });

  it('turns the toggle and the server gate off when the permission is revoked in device settings', async () => {
    const states: boolean[] = [];
    await renderProbe((value) => states.push(value));
    mockSet.mockClear();
    mockPersist.mockClear();
    mockReadNotificationsEnabled.mockResolvedValue(false);

    await resumeFromBackground();

    expect(states[states.length - 1]).toBe(false);
    expect(mockSet).toHaveBeenCalledWith(false);
    expect(mockPersist).toHaveBeenCalledWith(false, 'token-1');
  });

  it('turns the toggle back on when the permission is granted again in device settings', async () => {
    const states: boolean[] = [];
    await renderProbe((value) => states.push(value));
    mockReadNotificationsEnabled.mockResolvedValue(false);
    await resumeFromBackground();
    mockSet.mockClear();
    mockPersist.mockClear();
    mockReadNotificationsEnabled.mockResolvedValue(true);

    await resumeFromBackground();

    expect(states[states.length - 1]).toBe(true);
    expect(mockSet).toHaveBeenCalledWith(true);
    expect(mockWriteChoice).toHaveBeenCalledWith(true);
    expect(mockPersist).toHaveBeenCalledWith(true, 'token-1');
  });

  it('restores a stored opt-in on a fresh launch once the permission is granted', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(false);
    mockReadChoice.mockResolvedValue(true);
    const states: boolean[] = [];
    await renderProbe((value) => states.push(value));
    expect(states[states.length - 1]).toBe(false);
    await unmountProbe();
    mockSet.mockClear();
    mockPersist.mockClear();
    mockReadNotificationsEnabled.mockResolvedValue(true);

    await renderProbe((value) => states.push(value));

    expect(states[states.length - 1]).toBe(true);
    expect(mockPersist).toHaveBeenCalledWith(true, 'token-1');
  });

  it('sends the user to device settings when the denied permission cannot be requested again', async () => {
    mockRequest.mockResolvedValue(false);
    mockReadNotificationsEnabled.mockResolvedValue(false);
    const tree = await renderProbe();

    await press(tree, 'set-on');

    expect(mockSet).not.toHaveBeenCalled();
    expect(mockOpenNotificationSettings).toHaveBeenCalledTimes(1);
  });

  it('never asks the OS for permission again while turning notifications off', async () => {
    const tree = await renderProbe();

    await press(tree, 'set-off');
    await resumeFromBackground();

    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('collapses repeated enable taps into a single permission request', async () => {
    const holder: { resolve?: (value: boolean) => void } = {};
    mockRequest.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          holder.resolve = resolve;
        }),
    );
    const tree = await renderProbe();

    await act(async () => {
      const press = tree.root.findByProps({ testID: 'set-on' }).props
        .onPress as () => void;
      press();
      press();
      press();
      await Promise.resolve();
    });

    expect(mockRequest).toHaveBeenCalledTimes(1);

    await act(async () => {
      holder.resolve?.(true);
      await flush();
    });

    expect(mockSet).toHaveBeenCalledWith(true);
  });

  it('reports the explicit opt-out so the enable nag stays hidden', async () => {
    const optOuts: boolean[] = [];
    const tree = await renderProbe(
      () => undefined,
      (optedOut) => optOuts.push(optedOut),
    );
    await press(tree, 'set-off');
    mockReadNotificationsEnabled.mockResolvedValue(false);

    await resumeFromBackground();

    expect(optOuts[optOuts.length - 1]).toBe(true);
  });

  it('never opts a member out just because the permission is off', async () => {
    const optOuts: boolean[] = [];
    await renderProbe(
      () => undefined,
      (optedOut) => optOuts.push(optedOut),
    );
    mockReadNotificationsEnabled.mockResolvedValue(false);

    await resumeFromBackground();

    expect(optOuts[optOuts.length - 1]).toBe(false);
    expect(mockWriteChoice).not.toHaveBeenCalledWith(false);
  });

  it('keeps the enable nag eligible when the device blocks a previously granted permission', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(true);
    mockReadChoice.mockResolvedValue(true);
    const optOuts: boolean[] = [];
    await renderProbe(
      () => undefined,
      (optedOut) => optOuts.push(optedOut),
    );
    mockReadNotificationsEnabled.mockResolvedValue(false);

    await resumeFromBackground();

    expect(optOuts[optOuts.length - 1]).toBe(false);
    expect(mockWriteChoice).not.toHaveBeenCalledWith(false);
  });

  it('starts opted out when the stored choice is a revocation', async () => {
    mockReadChoice.mockResolvedValue(false);
    mockReadNotificationsEnabled.mockResolvedValue(false);
    const optOuts: boolean[] = [];

    await renderProbe(
      () => undefined,
      (optedOut) => optOuts.push(optedOut),
    );

    expect(optOuts[optOuts.length - 1]).toBe(true);
  });

  it('clears the opt-out once the permission is granted again', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(false);
    const optOuts: boolean[] = [];
    const tree = await renderProbe(
      () => undefined,
      (optedOut) => optOuts.push(optedOut),
    );
    await press(tree, 'set-off');
    await resumeFromBackground();
    expect(optOuts[optOuts.length - 1]).toBe(true);
    mockReadNotificationsEnabled.mockResolvedValue(true);

    await resumeFromBackground();

    expect(optOuts[optOuts.length - 1]).toBe(false);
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

  beforeEach(async () => {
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
    resetMocks(false, null);
    await primePreferenceStore(false);
  });

  afterEach(async () => {
    await unmountProbe();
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
    restoreAppStateAndSettings();
  });

  async function flushMicrotasks(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  it('enables the preference when the browser permission is granted on focus', async () => {
    mockSet.mockClear();
    mockPersist.mockClear();
    mockReadNotificationsEnabled.mockResolvedValue(true);

    await renderProbe();

    await act(async () => {
      fakeWindow.emit('focus');
      await flushMicrotasks();
    });

    expect(mockSet).toHaveBeenCalledWith(true);
    expect(mockPersist).toHaveBeenCalledWith(true, 'token-1');
  });

  it('disables the preference when the browser permission is revoked on visibility', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(true);
    await primePreferenceStore(true);

    await renderProbe();
    mockSet.mockClear();
    mockPersist.mockClear();
    mockReadNotificationsEnabled.mockResolvedValue(false);

    await act(async () => {
      fakeDocument.visibilityState = 'visible';
      fakeDocument.emit('visibilitychange');
      await flushMicrotasks();
    });

    expect(mockSet).toHaveBeenCalledWith(false);
    expect(mockPersist).toHaveBeenCalledWith(false, 'token-1');
  });

  it('does nothing when the browser permission matches the current preference', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(false);
    await primePreferenceStore(false);
    mockSet.mockClear();
    mockPersist.mockClear();

    await renderProbe();
    mockSet.mockClear();
    mockPersist.mockClear();

    await act(async () => {
      fakeWindow.emit('focus');
      await flushMicrotasks();
    });

    expect(mockSet).not.toHaveBeenCalled();
    expect(mockPersist).not.toHaveBeenCalled();
  });

  it('ignores visibility changes while the tab is hidden', async () => {
    mockReadNotificationsEnabled.mockResolvedValue(true);
    await primePreferenceStore(false);
    mockSet.mockClear();

    await renderProbe();
    mockSet.mockClear();

    await act(async () => {
      fakeDocument.visibilityState = 'hidden';
      fakeDocument.emit('visibilitychange');
      await flushMicrotasks();
    });

    expect(mockSet).not.toHaveBeenCalled();
  });
});
