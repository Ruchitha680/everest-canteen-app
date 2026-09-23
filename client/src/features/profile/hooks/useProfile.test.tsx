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

const mockPeekCachedProfile = jest.fn();
const mockSetCachedProfile = jest.fn();
jest.mock('../services/profileCache', () => ({
  peekCachedProfile: () => mockPeekCachedProfile(),
  setCachedProfile: (...args: unknown[]) => mockSetCachedProfile(...args),
}));

import { useProfile } from './useProfile';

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
    mockPeekCachedProfile.mockReset();
    mockPeekCachedProfile.mockReturnValue(null);
    mockSetCachedProfile.mockReset();
  });

  it('moves idle → loading → ready with the fetched profile', async () => {
    mockLoadProfile.mockResolvedValue({
      role: 'user',
      initial: 'D',
      displayName: 'Divya',
      email: 'divya@everest.engineering',
      phoneNumber: null,
    });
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
    expect(ready.profile.displayName).toBe('Divya');
  });

  it('shows the cached profile immediately on mount without a loading spinner', async () => {
    mockPeekCachedProfile.mockReturnValue({
      role: 'user',
      initial: 'D',
      displayName: 'Divya',
      email: 'divya@everest.engineering',
      phoneNumber: null,
    });
    mockLoadProfile.mockResolvedValue({
      role: 'user',
      initial: 'D',
      displayName: 'Divya',
      email: 'divya@everest.engineering',
      phoneNumber: null,
    });
    const { states, Probe } = createProbe();

    await act(async () => {
      renderer.create(<Probe />);
    });

    expect(states.some((state) => state.status === 'loading')).toBe(false);
    const first = states[0];
    if (first?.status === 'refreshing') {
      expect(first.profile.displayName).toBe('Divya');
    } else {
      throw new Error(
        `expected refreshing state, got ${first?.status ?? 'none'}`,
      );
    }
    const ready = states[states.length - 1];
    if (!ready || ready.status !== 'ready') {
      throw new Error(`expected ready state, got ${ready?.status ?? 'none'}`);
    }
    expect(ready.profile.displayName).toBe('Divya');
    expect(mockSetCachedProfile).toHaveBeenCalledWith(
      'fixed@everest.engineering',
      expect.objectContaining({ displayName: 'Divya' }),
    );
  });

  it('falls back to a placeholder profile when no identity is available', async () => {
    mockResolveIdentity.mockReturnValue(null);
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

  it('keeps the previous profile visible (refreshing) when retrying from ready', async () => {
    mockLoadProfile.mockResolvedValueOnce({
      role: 'user',
      initial: 'D',
      displayName: 'Divya',
      email: 'divya@everest.engineering',
      phoneNumber: null,
    });
    mockLoadProfile.mockResolvedValueOnce({
      role: 'user',
      initial: 'P',
      displayName: 'Priya',
      email: 'priya@everest.engineering',
      phoneNumber: null,
    });
    const { states, Probe } = createProbe();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<Probe />);
    });
    expect(states[states.length - 1]).toMatchObject({
      status: 'ready',
      profile: { displayName: 'Divya' },
    });

    const retryTrigger = tree.root.findByProps({ children: 'retry' });
    await act(async () => {
      retryTrigger.props.onPress();
    });

    const refreshing = states.find((state) => state.status === 'refreshing');
    expect(refreshing).toBeTruthy();
    if (refreshing?.status === 'refreshing') {
      expect(refreshing.profile.displayName).toBe('Divya');
    }
    const ready = states[states.length - 1];
    if (!ready || ready.status !== 'ready') {
      throw new Error(`expected ready state, got ${ready?.status ?? 'none'}`);
    }
    expect(ready.profile.displayName).toBe('Priya');
  });
});
