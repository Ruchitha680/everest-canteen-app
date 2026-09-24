import { act } from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (
    auth: unknown,
    callback: (user: Record<string, unknown> | null) => void,
  ) => mockOnAuthStateChanged(auth, callback),
  signOut: () => mockFirebaseSignOut(),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
}));

jest.mock('../services/roleService', () => ({
  fetchUserRole: (email: string) => mockFetchUserRole(email),
}));

jest.mock('../services/sessionTracker', () => ({
  subscribeToSessionInvalidation: (uid: string, handler: () => void) => {
    mockSubscribeToSessionInvalidation(uid, handler);
    return jest.fn();
  },
  subscribeToSessionSignedOut: (uid: string, handler: () => void) => {
    mockSubscribeToSessionSignedOut(uid, handler);
    return jest.fn();
  },
  startSessionStatusPolling: (uid: string, handler: () => void) => {
    mockStartSessionStatusPolling(uid, handler);
    return jest.fn();
  },
  startHeartbeatPolling: () => jest.fn(),
  startAppStateHeartbeat: () => jest.fn(),
  clearOwnSession: (uid: string) => mockClearOwnSession(uid),
  getOwnSession: (uid: string) => mockGetOwnSession(uid),
  storeOwnSession: (uid: string, sessionId: string) =>
    mockStoreOwnSession(uid, sessionId),
  reclaimSession: (uid: string, opts?: { fcmToken?: string }) =>
    mockReclaimSession(uid, opts),
  markSessionInvalidated: () => mockMarkSessionInvalidated(),
  hasSignedOutSignal: (uid: string) => mockHasSignedOutSignal(uid),
  hasInvalidationSignal: (uid: string) => mockHasInvalidationSignal(uid),
}));

jest.mock('../services/sessionService', () => ({
  getSessionStatus: () => mockGetSessionStatus(),
  checkSession: (...args: unknown[]) => mockCheckSession(...args),
  logoutSession: (...args: unknown[]) => mockLogoutSession(...args),
}));

jest.mock('../../notifications/hooks/useFCMToken', () => ({
  getDeviceFCMToken: () => mockGetDeviceFCMToken(),
}));

const mockGetFirebaseAuth = jest.fn();
const mockOnAuthStateChanged = jest.fn();
const mockFetchUserRole = jest.fn();
const mockFirebaseSignOut = jest.fn();
const mockSubscribeToSessionInvalidation = jest.fn();
const mockSubscribeToSessionSignedOut = jest.fn();
const mockStartSessionStatusPolling = jest.fn();
const mockClearOwnSession = jest.fn();
const mockGetOwnSession = jest.fn();
const mockStoreOwnSession = jest.fn();
const mockGetSessionStatus = jest.fn();
const mockCheckSession = jest.fn();
const mockLogoutSession = jest.fn();
const mockMarkSessionInvalidated = jest.fn();
const mockGetDeviceFCMToken = jest.fn();
const mockHasSignedOutSignal = jest.fn();
const mockHasInvalidationSignal = jest.fn();
const mockReclaimSession = jest.fn();

import { SessionProvider, useSession } from './SessionContext';

type AuthCallback = (user: Record<string, unknown> | null) => void;

function captureListener(): { emit: AuthCallback; unsubscribe: jest.Mock } {
  const registered = mockOnAuthStateChanged.mock.calls[0];
  if (!registered) {
    throw new Error('onAuthStateChanged was never called');
  }
  const resultCount = mockOnAuthStateChanged.mock.results.length;
  const lastResult = mockOnAuthStateChanged.mock.results[resultCount - 1];
  if (!lastResult) {
    throw new Error('onAuthStateChanged never returned an unsubscribe');
  }
  return {
    emit: registered[1],
    unsubscribe: lastResult.value as jest.Mock,
  };
}

function probeLabel(session: ReturnType<typeof useSession>): string {
  return [
    `loading:${session.isLoading}`,
    `auth:${session.isAuthenticated}`,
    `role:${String(session.role)}`,
    `user:${session.user ? session.user.uid : 'null'}`,
    `reason:${String(session.sessionEndedReason)}`,
  ].join('|');
}

function Probe({
  onValue,
}: {
  onValue?: (s: ReturnType<typeof useSession>) => void;
}) {
  const session = useSession();
  onValue?.(session);
  return (
    <Text
      testID="probe"
      onPress={() => session.setRole('chef')}
      onLongPress={() => session.clearSession()}
    >
      {probeLabel(session)}
    </Text>
  );
}

async function renderProvider(
  onValue?: (s: ReturnType<typeof useSession>) => void,
): Promise<renderer.ReactTestRenderer> {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SessionProvider>
        <Probe onValue={onValue} />
      </SessionProvider>,
    );
  });
  return tree;
}

async function settle(tree: renderer.ReactTestRenderer): Promise<string> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
  return tree.root.findByProps({ testID: 'probe' }).props.children as string;
}

describe('SessionContext', () => {
  beforeEach(() => {
    mockGetFirebaseAuth.mockReset();
    mockOnAuthStateChanged.mockReset();
    mockFetchUserRole.mockReset();
    mockFirebaseSignOut.mockReset();
    mockSubscribeToSessionInvalidation.mockReset();
    mockSubscribeToSessionSignedOut.mockReset();
    mockStartSessionStatusPolling.mockReset();
    mockClearOwnSession.mockReset();
    mockGetOwnSession.mockReset();
    mockGetSessionStatus.mockReset();
    mockCheckSession.mockReset();
    mockLogoutSession.mockReset();
    mockStoreOwnSession.mockReset();
    mockGetDeviceFCMToken.mockReset();
    mockMarkSessionInvalidated.mockReset();
    mockHasSignedOutSignal.mockReset();
    mockHasInvalidationSignal.mockReset();
    mockReclaimSession.mockReset();
    // A genuine remote expiry (no sibling sentinel) stays 'expired'.
    mockHasSignedOutSignal.mockReturnValue(false);
    mockHasInvalidationSignal.mockReturnValue(false);
    mockFirebaseSignOut.mockResolvedValue(undefined);
    mockGetDeviceFCMToken.mockResolvedValue(null);
    mockLogoutSession.mockResolvedValue({ ok: true, sessionId: 'own-session' });
    mockReclaimSession.mockImplementation(
      async (uid: string, opts?: { fcmToken?: string }) => {
        const result = await mockCheckSession({
          sessionId: 'restore-session-id',
          fcmToken: opts?.fcmToken ?? undefined,
        });
        if (result?.ok && result.status === 'registered') {
          mockStoreOwnSession(uid, result.sessionId ?? 'restore-session-id');
        }
      },
    );
    // Default re-verification state: the server's active session is NOT this
    // tab's own, so the invalidation routine is allowed to sign out.
    mockGetSessionStatus.mockResolvedValue({
      ok: true,
      status: 'active',
      sessionId: 'other-session',
    });
    mockGetOwnSession.mockResolvedValue('own-session');
    mockOnAuthStateChanged.mockImplementation(
      (_auth: unknown, callback: AuthCallback) => {
        void callback;
        return jest.fn();
      },
    );
    mockGetFirebaseAuth.mockReturnValue({});
  });

  it('registers one listener and starts loading before the first determination', async () => {
    let last!: ReturnType<typeof useSession>;
    const tree = await renderProvider((s) => {
      last = s;
    });

    const listener = captureListener();
    expect(listener.unsubscribe).toBeDefined();

    expect(probeLabel(last)).toContain('loading:true');
    expect(probeLabel(last)).toContain('auth:false');

    await act(async () => {
      listener.emit(null);
    });
    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:null',
    );
  });

  it('a null after a role-less verification session stays silent (registration flow)', async () => {
    let captured!: ReturnType<typeof useSession>;
    const tree = await renderProvider((s) => {
      captured = s;
    });
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValueOnce({ ok: false });

    // Email-link verification materializes a user whose role cannot load.
    await act(async () => {
      listener.emit({ uid: 'uid-new', email: 'new@everest.engineering' });
    });
    await settle(tree);
    expect(captured.isAuthenticated).toBe(false);

    // Create Account signs the Firebase session out internally.
    await act(async () => {
      listener.emit(null);
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:null',
    );
  });

  it('first null determination clears state without an expiry notice', async () => {
    const tree = await renderProvider();
    await act(async () => {
      captureListener().emit(null);
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:null',
    );
  });

  it('a valid user fetches a role and becomes authenticated', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:true|role:user|user:uid-9|reason:null',
    );
    expect(mockFetchUserRole).toHaveBeenCalledWith(
      'member@everest.engineering',
    );
  });

  it('role-fetch failure keeps the user but withholds authentication', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: false });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:uid-9|reason:null',
    );
  });

  it('keeps a role published via setRole even when the re-fetch fails', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    // The async /users/profile re-fetch fails (transient network), but an
    // active sign-in already published the role synchronously via setRole.
    mockFetchUserRole.mockResolvedValue({ ok: false });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    // LoginScreen calls onSignIn -> setRole right after the signIn resolves.
    await act(async () => {
      tree.root.findByProps({ testID: 'probe' }).props.onPress();
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:true|role:chef|user:uid-9|reason:null',
    );
  });

  it('keeps a role published before the auth event when the re-fetch fails', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: false });

    // LoginScreen publishes the role once the signIn promise settles; the
    // Firebase auth-state event for the same user has not fired yet (it is
    // queued behind the token refresh / session-check latency).
    await act(async () => {
      tree.root.findByProps({ testID: 'probe' }).props.onPress();
    });
    expect(await settle(tree)).toContain('role:chef');

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:true|role:chef|user:uid-9|reason:null',
    );
  });

  it('keeps the resolved role when auth state re-emits and the re-fetch fails', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    // A second determination for the same member (e.g. an id-token refresh)
    // must not wipe the already-resolved role while its re-fetch is in flight.
    mockFetchUserRole.mockResolvedValue({ ok: false });
    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:true|role:user|user:uid-9|reason:null',
    );
  });

  it('a transport failure on a fresh restore keeps the session restoring instead of signing out', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: false, reason: 'network' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });

    expect(await settle(tree)).toBe(
      'loading:true|auth:false|role:null|user:uid-9|reason:null',
    );

    mockFetchUserRole.mockResolvedValueOnce({ ok: true, role: 'user' });
    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:true|role:user|user:uid-9|reason:null',
    );
  });

  it('retryRestore re-attempts the role fetch after a failure', async () => {
    let captured!: ReturnType<typeof useSession>;
    const tree = await renderProvider((s) => {
      captured = s;
    });
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValueOnce({ ok: false });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    mockFetchUserRole.mockResolvedValueOnce({ ok: true, role: 'chef' });
    await act(async () => {
      captured.retryRestore();
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:true|role:chef|user:uid-9|reason:null',
    );
  });

  it('losing a previously valid session marks the reason expired', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    await act(async () => {
      listener.emit(null);
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:expired',
    );
  });

  it('clearSession clears eagerly and maps the later null event to signedOut', async () => {
    let _captured!: ReturnType<typeof useSession>;
    const tree = await renderProvider((s) => {
      _captured = s;
    });
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    await act(async () => {
      tree.root.findByProps({ testID: 'probe' }).props.onLongPress();
    });
    // Eager clear happens immediately, no platform event needed.
    expect(tree.root.findByProps({ testID: 'probe' }).props.children).toBe(
      'loading:false|auth:false|role:null|user:null|reason:signedOut',
    );

    await act(async () => {
      listener.emit(null);
    });
    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:signedOut',
    );
  });

  it('dismissSessionEndedNotice resets the reason', async () => {
    let captured!: ReturnType<typeof useSession>;
    const tree = await renderProvider((s) => {
      captured = s;
    });
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);
    await act(async () => {
      listener.emit(null);
    });
    await settle(tree);

    await act(async () => {
      captured.dismissSessionEndedNotice();
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:null',
    );
  });

  it('retains uid, setRole and getIdToken for existing consumers', async () => {
    const getIdToken = jest.fn().mockResolvedValue('id-token-7');
    mockGetFirebaseAuth.mockReturnValue({
      currentUser: { uid: 'uid-42', getIdToken },
    });
    let captured!: ReturnType<typeof useSession>;
    const tree = await renderProvider((s) => {
      captured = s;
    });
    await act(async () => {
      captureListener().emit(null);
    });
    await settle(tree);

    expect(captured.uid).toBe('uid-42');
    await expect(captured.getIdToken()).resolves.toBe('id-token-7');

    await act(async () => {
      tree.root.findByProps({ testID: 'probe' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'probe' }).props.children).toContain(
      'role:chef',
    );
  });

  it('starts session guards once a user resolves and stops them on the next user', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    expect(mockSubscribeToSessionInvalidation).toHaveBeenCalledWith(
      'uid-9',
      expect.any(Function),
    );
    expect(mockStartSessionStatusPolling).toHaveBeenCalledWith(
      'uid-9',
      expect.any(Function),
    );

    mockStartSessionStatusPolling.mockReset();
    await act(async () => {
      listener.emit({ uid: 'uid-10', email: 'other@everest.engineering' });
    });
    await settle(tree);

    expect(mockStartSessionStatusPolling).toHaveBeenCalledWith(
      'uid-10',
      expect.any(Function),
    );
  });

  it('invalidation from the status poll ends the session and signs out of Firebase', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    const pollingHandler = mockStartSessionStatusPolling.mock.calls[0][1];
    await act(async () => {
      pollingHandler();
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:invalidated',
    );
    expect(mockClearOwnSession).toHaveBeenCalledWith('uid-9');
    expect(mockLogoutSession).toHaveBeenCalledWith('own-session');
    expect(mockMarkSessionInvalidated).toHaveBeenCalled();
    expect(mockFirebaseSignOut).toHaveBeenCalledTimes(1);

    // The auth-null event fired by the Firebase sign-out must keep 'invalidated'.
    await act(async () => {
      listener.emit(null);
    });
    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:invalidated',
    );
  });

  it('invalidation from a sibling tab sentinel ends the session the same way', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    const storageHandler = mockSubscribeToSessionInvalidation.mock.calls[0][1];
    await act(async () => {
      storageHandler();
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:invalidated',
    );
    expect(mockClearOwnSession).toHaveBeenCalledWith('uid-9');
    expect(mockMarkSessionInvalidated).toHaveBeenCalled();
    expect(mockFirebaseSignOut).toHaveBeenCalledTimes(1);
  });

  it('a deliberate sibling sign-out ends the session silently', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    const signedOutHandler = mockSubscribeToSessionSignedOut.mock.calls[0][1];
    await act(async () => {
      signedOutHandler();
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:signedOut',
    );
    expect(mockClearOwnSession).toHaveBeenCalledWith('uid-9');
    // The sibling already signs the shared Firebase session out; this tab
    // must not run the invalidation takeover routine.
    expect(mockFirebaseSignOut).not.toHaveBeenCalled();
    expect(mockMarkSessionInvalidated).not.toHaveBeenCalled();

    // The auth-null fired by the sibling's Firebase sign-out stays silent.
    await act(async () => {
      listener.emit(null);
    });
    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:signedOut',
    );
  });

  it('an auth-null before the sibling storage event is silent when a sign-out sentinel exists', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });
    mockHasSignedOutSignal.mockReturnValue(true);

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    // The sibling wrote its sign-out sentinel, but this tab's storage event is
    // still throttled/queued when the shared Firebase session's auth-null lands.
    await act(async () => {
      listener.emit(null);
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:signedOut',
    );
  });

  it('an auth-null before a takeover storage event maps to the invalidated overlay', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });
    mockHasInvalidationSignal.mockReturnValue(true);

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    // The sibling's takeover tab wrote its invalidation sentinel and then
    // signed the shared Firebase session out; this tab's storage event is still
    // queued when the auth-null lands.
    await act(async () => {
      listener.emit(null);
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:false|role:null|user:null|reason:invalidated',
    );
  });

  it('ignores a stale invalidation broadcast when this tab still owns the active session', async () => {
    const tree = await renderProvider();
    const listener = captureListener();
    mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });

    await act(async () => {
      listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
    });
    await settle(tree);

    // This tab has just taken over: the server's active session is its own.
    mockGetSessionStatus.mockResolvedValue({
      ok: true,
      status: 'active',
      sessionId: 'active-session',
    });
    mockGetOwnSession.mockResolvedValue('active-session');

    const storageHandler = mockSubscribeToSessionInvalidation.mock.calls[0][1];
    await act(async () => {
      storageHandler();
    });

    expect(await settle(tree)).toBe(
      'loading:false|auth:true|role:user|user:uid-9|reason:null',
    );
    expect(mockFirebaseSignOut).not.toHaveBeenCalled();
    expect(mockClearOwnSession).not.toHaveBeenCalled();
  });

  it('unsubscribes from the auth listener on unmount', async () => {
    const tree = await renderProvider();
    const listener = captureListener();

    await act(async () => {
      tree.unmount();
    });

    expect(listener.unsubscribe).toHaveBeenCalled();
  });

  describe('reclaimSessionOnRestore', () => {
    async function mountSignedIn() {
      const tree = await renderProvider();
      const listener = captureListener();
      mockFetchUserRole.mockResolvedValue({ ok: true, role: 'user' });
      await act(async () => {
        listener.emit({ uid: 'uid-9', email: 'member@everest.engineering' });
      });
      await settle(tree);
      return tree;
    }

    it('re-registers when the server reports no session after a refresh', async () => {
      mockGetOwnSession.mockResolvedValue('own-session');
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });
      mockCheckSession.mockResolvedValue({
        ok: true,
        status: 'registered',
        sessionId: 'owned-session',
      });

      await mountSignedIn();

      expect(mockCheckSession).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId: expect.any(String),
          fcmToken: undefined,
        }),
      );
      expect(mockStoreOwnSession.mock.calls[0][0]).toBe('uid-9');
      expect(mockStoreOwnSession).toHaveBeenCalledTimes(1);
    });

    it('does nothing when the server still shows this tab own session', async () => {
      mockGetOwnSession.mockResolvedValue('own-session');
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'active',
        sessionId: 'own-session',
      });

      await mountSignedIn();

      expect(mockCheckSession).not.toHaveBeenCalled();
    });

    it('does nothing when another login owns the active session', async () => {
      mockGetOwnSession.mockResolvedValue('own-session');
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'active',
        sessionId: 'other-session',
      });

      await mountSignedIn();

      expect(mockCheckSession).not.toHaveBeenCalled();
    });

    it('does nothing when the session was invalidated', async () => {
      mockGetOwnSession.mockResolvedValue('own-session');
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'invalidated',
      });

      await mountSignedIn();

      expect(mockCheckSession).not.toHaveBeenCalled();
    });

    it('does nothing when the tab holds no own session', async () => {
      mockGetOwnSession.mockResolvedValue(null);
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });

      await mountSignedIn();

      expect(mockCheckSession).not.toHaveBeenCalled();
    });
  });
});
