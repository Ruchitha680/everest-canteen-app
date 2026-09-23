import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

const mockClearSession = jest.fn();

const mockServiceSignOut = jest.fn();

const mockMarkSessionSignedOut = jest.fn();

jest.mock('../../auth/services/authService', () => ({
  signOut: (...args: unknown[]) => mockServiceSignOut(...args),
}));

jest.mock('../../auth/services/sessionTracker', () => ({
  markSessionSignedOut: () => mockMarkSessionSignedOut(),
}));

jest.mock('../../auth/context/SessionContext', () => ({
  useSession: () => ({
    clearSession: mockClearSession,
    getIdToken: jest.fn().mockResolvedValue('mock-token'),
  }),
}));

import { useSignOut } from './useSignOut';

function deferred(): {
  promise: Promise<void>;
  resolve: () => void;
} {
  let resolve!: () => void;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

async function renderProbe(): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<HookProbe />);
  });
  return tree;
}

function triggerOf(tree: renderer.ReactTestRenderer) {
  return tree.root.findByProps({ testID: 'go' });
}

describe('useSignOut (spec 010)', () => {
  beforeEach(() => {
    mockClearSession.mockReset();
    mockServiceSignOut.mockReset();
    mockMarkSessionSignedOut.mockReset();
  });

  it('clears session eagerly, then signs out; no direct navigation (guard redirects)', async () => {
    let release!: () => void;
    mockServiceSignOut.mockImplementationOnce(
      () =>
        new Promise<void>((res) => {
          release = res;
        }),
    );

    const probe = await renderProbe();

    await act(async () => {
      triggerOf(probe).props.onPress();
    });

    // Eager local clear precedes the network revoke…
    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(mockServiceSignOut).toHaveBeenCalledTimes(1);
    // Sibling tabs are told about the deliberate sign-out before the shared
    // Firebase session is revoked.
    expect(mockMarkSessionSignedOut).toHaveBeenCalledTimes(1);
    // clearSession already flips isAuthenticated to false, which lets
    // AuthGuard redirect to /sign-in. The hook must not navigate itself,
    // otherwise the Sign-In page renders twice (the blink).
    expect(triggerOf(probe).props.children).toBe('pending');

    await act(async () => {
      release();
      await Promise.resolve();
    });

    expect(triggerOf(probe).props.children).toBe('idle');
  });

  it('ignores duplicate invocations while a sign-out is in flight', async () => {
    const gate = deferred();
    mockServiceSignOut.mockImplementation(() => gate.promise);

    const probe = await renderProbe();

    await act(async () => {
      triggerOf(probe).props.onPress();
      triggerOf(probe).props.onPress();
    });
    expect(mockServiceSignOut).toHaveBeenCalledTimes(1);
    expect(triggerOf(probe).props.children).toBe('pending');

    await act(async () => {
      gate.resolve();
      await Promise.resolve();
    });

    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(triggerOf(probe).props.children).toBe('idle');
  });

  it('still clears session when the revoke rejects (best-effort)', async () => {
    mockServiceSignOut.mockRejectedValueOnce(new Error('offline'));

    const probe = await renderProbe();
    await act(async () => {
      triggerOf(probe).props.onPress();
      await Promise.resolve();
    });

    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(triggerOf(probe).props.children).toBe('idle');
  });
});

function HookProbe() {
  const { signOut, isPending } = useSignOut();
  return (
    <Text testID="go" onPress={signOut}>
      {isPending ? 'pending' : 'idle'}
    </Text>
  );
}
