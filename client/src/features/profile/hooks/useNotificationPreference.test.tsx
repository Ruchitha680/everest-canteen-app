import { act } from 'react';
import { Pressable } from 'react-native';
import renderer from 'react-test-renderer';

import {
  requestNotificationPermission,
  setNotificationPreference,
  subscribeNotificationsEnabled,
} from '../services/notificationPreference';
import { useNotificationPreference } from './useNotificationPreference';

jest.mock('../services/notificationPreference', () => {
  let enabled = false;
  const listeners = new Set();
  return {
    readNotificationPreference: jest.fn(async () => enabled),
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

function HookProbe({ onValue }: { onValue: (enabled: boolean) => void }) {
  const { enabled, setEnabled } = useNotificationPreference();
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
  });

  it('requests permission before turning notifications on', async () => {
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
    // Remains off (initial state).
    expect(states[states.length - 1]).toBe(false);
  });
});
