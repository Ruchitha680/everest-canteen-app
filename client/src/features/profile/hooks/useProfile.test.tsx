import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

const mockLoadProfile = jest.fn();
const mockResolveIdentity = jest.fn(
  (_role: 'user' | 'chef'): string | null => 'fixed@everest.engineering',
);

jest.mock('../services/profileService', () => ({
  ...jest.requireActual<Record<string, unknown>>('../services/profileService'),
  resolveIdentityEmail: (role: 'user' | 'chef') => mockResolveIdentity(role),
  fetchProfileByEmail: (...args: unknown[]) => mockLoadProfile(...args),
}));

jest.mock('../services/notificationPreference', () => ({
  readNotificationPreference: jest.fn(),
}));

import { readNotificationPreference } from '../services/notificationPreference';
import { useProfile } from './useProfile';

const mockReadNotifications =
  readNotificationPreference as unknown as jest.Mock;

import type { ProfileLoadState } from '../types';

function HookProbe({
  role,
  onState,
}: {
  role: 'user' | 'chef';
  onState: (state: ProfileLoadState) => void;
}) {
  const { state, retry } = useProfile(role);
  onState(state);
  return (
    <Text
      onPress={() => {
        retry();
      }}
    >
      retry
    </Text>
  );
}

describe('useProfile', () => {
  function createProbe() {
    const states: ProfileLoadState[] = [];
    const Probe = () => (
      <HookProbe role="user" onState={(state) => states.push(state)} />
    );
    return { states, Probe };
  }

  beforeEach(() => {
    mockLoadProfile.mockReset();
    mockResolveIdentity.mockReset();
    mockResolveIdentity.mockReturnValue('fixed@everest.engineering');
    mockReadNotifications.mockReset();
    mockReadNotifications.mockResolvedValue(true);
  });

  it('moves idle → loading → ready with the stored notification flag', async () => {
    mockLoadProfile.mockResolvedValue({
      role: 'user',
      initial: 'D',
      displayName: 'Divya',
      email: 'divya@everest.engineering',
      phoneNumber: null,
      notificationsEnabled: true,
    });
    mockReadNotifications.mockResolvedValue(false);
    const { states, Probe } = createProbe();

    await act(async () => {
      renderer.create(<Probe />);
    });

    expect(states[0]).toMatchObject({ status: 'idle' });
    expect(states.some((state) => state.status === 'loading')).toBe(true);
    const ready = states[states.length - 1];
    if (!ready || ready.status !== 'ready') {
      throw new Error(`expected ready state, got ${ready?.status ?? 'none'}`);
    }
    expect(ready.profile.notificationsEnabled).toBe(false);
  });

  it('falls back to a placeholder profile when no identity is available', async () => {
    mockResolveIdentity.mockReturnValue(null);
    mockReadNotifications.mockResolvedValue(false);
    const { states, Probe } = createProbe();

    await act(async () => {
      renderer.create(<Probe />);
    });

    const ready = states[states.length - 1];
    if (!ready || ready.status !== 'ready') {
      throw new Error(`expected ready state, got ${ready?.status ?? 'none'}`);
    }
    expect(ready.profile).toStrictEqual({
      role: 'user',
      initial: 'U',
      displayName: 'User',
      email: null,
      phoneNumber: null,
      notificationsEnabled: false,
    });
    expect(mockLoadProfile).not.toHaveBeenCalled();
  });

  it('lands in the error state when loading fails', async () => {
    mockLoadProfile.mockRejectedValue(new Error('offline'));
    const { states, Probe } = createProbe();

    await act(async () => {
      renderer.create(<Probe />);
    });

    expect(states[states.length - 1]).toMatchObject({ status: 'error' });
  });

  it('retry re-runs the load after a failure', async () => {
    mockLoadProfile.mockRejectedValueOnce(new Error('offline'));
    mockLoadProfile.mockResolvedValueOnce({
      role: 'user',
      initial: 'D',
      displayName: 'Divya',
      email: 'divya@everest.engineering',
      phoneNumber: null,
      notificationsEnabled: true,
    });
    const { states, Probe } = createProbe();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<Probe />);
    });
    expect(states[states.length - 1]).toMatchObject({ status: 'error' });

    const retryTrigger = tree.root.findByProps({ children: 'retry' });
    await act(async () => {
      retryTrigger.props.onPress();
    });

    expect(mockLoadProfile).toHaveBeenCalledTimes(2);
    const ready = states.find((state) => state.status === 'ready');
    expect(ready).toBeTruthy();
  });
});
