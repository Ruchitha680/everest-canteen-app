import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

const mockClearSession = jest.fn();
const mockReplace = jest.fn();
const mockUseRouter = jest.fn(() => ({ replace: mockReplace }));

jest.mock('expo-router', () => ({
  useRouter: () => mockUseRouter(),
}));

const mockServiceSignOut = jest.fn();

jest.mock('../../auth/services/authService', () => ({
  signOut: (...args: unknown[]) => mockServiceSignOut(...args),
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
    mockReplace.mockReset();
    mockServiceSignOut.mockReset();
  });

  it('clears session eagerly, then signs out and routes to sign-in', async () => {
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
    // …and navigation waits for the revoke to settle.
    expect(mockReplace).not.toHaveBeenCalled();

    await act(async () => {
      release();
      await Promise.resolve();
    });

    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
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

    expect(mockReplace).toHaveBeenCalledTimes(1);
    expect(triggerOf(probe).props.children).toBe('idle');
  });

  it('still navigates when the revoke rejects (best-effort)', async () => {
    mockServiceSignOut.mockRejectedValueOnce(new Error('offline'));

    const probe = await renderProbe();
    await act(async () => {
      triggerOf(probe).props.onPress();
      await Promise.resolve();
    });

    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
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
