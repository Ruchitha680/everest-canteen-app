import { act } from 'react';
import { Pressable } from 'react-native';
import renderer from 'react-test-renderer';

import {
  getNotificationsEnabledSync,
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

const mockGetIdToken: jest.Mock<Promise<string | null>, []> = jest.fn(
  async () => 'token-1',
);

function HookProbe({ onValue }: { onValue: (enabled: boolean) => void }) {
  const { enabled, setEnabled } = useNotificationPreference(mockGetIdToken);
  onValue(enabled);
  return (
    <Pressable
      testID="set-on"
      onPress={() => {
        void setEnabled(true);
      }}
    >
      set
    </Pressable>
  );
}

describe('useNotificationPreference', () => {
  beforeEach(() => {
    mockRequest.mockReset().mockResolvedValue(true);
    mockSet.mockReset().mockResolvedValue(undefined);
    mockSubscribe.mockClear();
    mockPersist.mockReset().mockResolvedValue(undefined);
    mockGetIdToken.mockReset().mockResolvedValue('token-1');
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
});
