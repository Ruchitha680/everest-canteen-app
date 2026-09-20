import {
  clearOwnSession,
  getOwnSession,
  hasInvalidationSignal,
  hasSignedOutSignal,
  markSessionInvalidated,
  markSessionSignedOut,
  POLL_INTERVAL_MS,
  storeOwnSession,
  subscribeToSessionInvalidation,
  subscribeToSessionSignedOut,
  startSessionStatusPolling,
  startHeartbeatPolling,
} from './sessionTracker';

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
}));

jest.mock('./sessionService', () => ({
  checkSession: jest.fn(),
  getSessionStatus: jest.fn(),
  sendHeartbeat: jest.fn(),
}));

import {
  checkSession,
  getSessionStatus,
  sendHeartbeat,
} from './sessionService';

const mockGetSessionStatus = jest.mocked(getSessionStatus);
const mockCheckSession = jest.mocked(checkSession);
const mockSendHeartbeat = jest.mocked(sendHeartbeat);
const mockGetFirebaseAuth = jest.fn();

describe('sessionTracker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('markSessionInvalidated', () => {
    it('writes sentinel key to localStorage keyed by the current user uid', () => {
      const mockSetItem = jest.fn();
      Object.defineProperty(global, 'localStorage', {
        value: { setItem: mockSetItem },
        writable: true,
      });
      mockGetFirebaseAuth.mockReturnValue({
        currentUser: { uid: 'user-123' },
      });

      markSessionInvalidated();

      expect(mockSetItem).toHaveBeenCalledWith(
        'everest.sessionInvalidated.user-123',
        expect.any(String),
      );
    });

    it('does not write when there is no signed-in user', () => {
      const mockSetItem = jest.fn();
      Object.defineProperty(global, 'localStorage', {
        value: { setItem: mockSetItem },
        writable: true,
      });
      mockGetFirebaseAuth.mockReturnValue({ currentUser: null });

      markSessionInvalidated();

      expect(mockSetItem).not.toHaveBeenCalled();
    });
  });

  describe('subscribeToSessionInvalidation', () => {
    it('registers a storage event listener', () => {
      const addSpy = jest.fn();
      const removeSpy = jest.fn();
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: addSpy,
          removeEventListener: removeSpy,
        },
        writable: true,
      });

      const unsub = subscribeToSessionInvalidation('user-123', jest.fn());

      expect(addSpy).toHaveBeenCalledWith('storage', expect.any(Function));

      unsub();

      expect(removeSpy).toHaveBeenCalledWith('storage', expect.any(Function));
    });

    it('calls handler when matching storage key changes', () => {
      const holder: { handler: ((event: StorageEvent) => void) | null } = {
        handler: null,
      };
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(
            (event: string, handler: (e: StorageEvent) => void) => {
              if (event === 'storage') {
                holder.handler = handler;
              }
            },
          ),
          removeEventListener: jest.fn(),
        },
        writable: true,
      });

      const handler = jest.fn();
      subscribeToSessionInvalidation('user-123', handler);

      holder.handler?.({
        key: 'everest.sessionInvalidated.user-123',
      } as StorageEvent);

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('does not call handler for different user key', () => {
      const holder: { handler: ((event: StorageEvent) => void) | null } = {
        handler: null,
      };
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(
            (event: string, handler: (e: StorageEvent) => void) => {
              if (event === 'storage') {
                holder.handler = handler;
              }
            },
          ),
          removeEventListener: jest.fn(),
        },
        writable: true,
      });

      const handler = jest.fn();
      subscribeToSessionInvalidation('user-123', handler);

      holder.handler?.({
        key: 'everest.sessionInvalidated.user-456',
      } as StorageEvent);

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('markSessionSignedOut', () => {
    it('writes the signed-out sentinel keyed by the current user uid', () => {
      const mockSetItem = jest.fn();
      Object.defineProperty(global, 'localStorage', {
        value: { setItem: mockSetItem },
        writable: true,
      });
      mockGetFirebaseAuth.mockReturnValue({
        currentUser: { uid: 'user-123' },
      });

      markSessionSignedOut();

      expect(mockSetItem).toHaveBeenCalledWith(
        'everest.signedOut.user-123',
        expect.any(String),
      );
    });

    it('does not write when there is no signed-in user', () => {
      const mockSetItem = jest.fn();
      Object.defineProperty(global, 'localStorage', {
        value: { setItem: mockSetItem },
        writable: true,
      });
      mockGetFirebaseAuth.mockReturnValue({ currentUser: null });

      markSessionSignedOut();

      expect(mockSetItem).not.toHaveBeenCalled();
    });
  });

  describe('subscribeToSessionSignedOut', () => {
    it('registers a storage event listener', () => {
      const addSpy = jest.fn();
      const removeSpy = jest.fn();
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: addSpy,
          removeEventListener: removeSpy,
        },
        writable: true,
      });

      const unsub = subscribeToSessionSignedOut('user-123', jest.fn());

      expect(addSpy).toHaveBeenCalledWith('storage', expect.any(Function));

      unsub();

      expect(removeSpy).toHaveBeenCalledWith('storage', expect.any(Function));
    });

    it('calls handler when the matching signed-out key changes', () => {
      const holder: { handler: ((event: StorageEvent) => void) | null } = {
        handler: null,
      };
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(
            (event: string, handler: (e: StorageEvent) => void) => {
              if (event === 'storage') {
                holder.handler = handler;
              }
            },
          ),
          removeEventListener: jest.fn(),
        },
        writable: true,
      });

      const handler = jest.fn();
      subscribeToSessionSignedOut('user-123', handler);

      holder.handler?.({
        key: 'everest.signedOut.user-123',
      } as StorageEvent);

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('does not call handler for a different user key', () => {
      const holder: { handler: ((event: StorageEvent) => void) | null } = {
        handler: null,
      };
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(
            (event: string, handler: (e: StorageEvent) => void) => {
              if (event === 'storage') {
                holder.handler = handler;
              }
            },
          ),
          removeEventListener: jest.fn(),
        },
        writable: true,
      });

      const handler = jest.fn();
      subscribeToSessionSignedOut('user-123', handler);

      holder.handler?.({
        key: 'everest.sessionInvalidated.user-123',
      } as StorageEvent);

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('hasSignedOutSignal', () => {
    it('returns true when a sibling wrote the sign-out sentinel', () => {
      Object.defineProperty(global, 'window', {
        value: { localStorage: { getItem: () => '123' } },
        writable: true,
      });

      expect(hasSignedOutSignal('user-123')).toBe(true);
    });

    it('returns false when no sentinel is present', () => {
      Object.defineProperty(global, 'window', {
        value: { localStorage: { getItem: () => null } },
        writable: true,
      });

      expect(hasSignedOutSignal('user-123')).toBe(false);
    });
  });

  describe('hasInvalidationSignal', () => {
    it('returns true when a sibling wrote the takeover sentinel', () => {
      Object.defineProperty(global, 'window', {
        value: { localStorage: { getItem: () => '123' } },
        writable: true,
      });

      expect(hasInvalidationSignal('user-123')).toBe(true);
    });

    it('returns false when no takeover sentinel is present', () => {
      Object.defineProperty(global, 'window', {
        value: { localStorage: { getItem: () => null } },
        writable: true,
      });

      expect(hasInvalidationSignal('user-123')).toBe(false);
    });
  });

  describe('own-session helpers (shared localStorage on web)', () => {
    it('storeOwnSession writes to localStorage and clears the invalidation sentinel', () => {
      const localStorage = { setItem: jest.fn(), removeItem: jest.fn() };
      Object.defineProperty(global, 'window', {
        value: { localStorage },
        writable: true,
      });

      storeOwnSession('user-123', 'session-abc');

      expect(localStorage.setItem).toHaveBeenCalledWith(
        'everest.ownSession.user-123',
        'session-abc',
      );
      expect(localStorage.removeItem).toHaveBeenCalledWith(
        'everest.sessionInvalidated.user-123',
      );
    });

    it('storeOwnSession clears a stale sibling sign-out sentinel', () => {
      const localStorage = { setItem: jest.fn(), removeItem: jest.fn() };
      Object.defineProperty(global, 'window', {
        value: { localStorage },
        writable: true,
      });

      storeOwnSession('user-123', 'session-abc');

      expect(localStorage.removeItem).toHaveBeenCalledWith(
        'everest.signedOut.user-123',
      );
    });

    it('getOwnSession reads the shared localStorage', async () => {
      Object.defineProperty(global, 'window', {
        value: {
          localStorage: { getItem: () => 'session-abc' },
        },
        writable: true,
      });

      await expect(getOwnSession('user-123')).resolves.toBe('session-abc');
    });

    it('getOwnSession returns null when storage is unavailable', async () => {
      Object.defineProperty(global, 'window', {
        value: {},
        writable: true,
      });

      await expect(getOwnSession('user-123')).resolves.toBeNull();
    });

    it('clearOwnSession removes the key from localStorage', () => {
      const localStorage = { removeItem: jest.fn() };
      Object.defineProperty(global, 'window', {
        value: { localStorage },
        writable: true,
      });

      clearOwnSession('user-123');

      expect(localStorage.removeItem).toHaveBeenCalledWith(
        'everest.ownSession.user-123',
      );
    });
  });

  describe('startSessionStatusPolling', () => {
    beforeEach(() => {
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
        },
        writable: true,
      });
      Object.defineProperty(global, 'document', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          visibilityState: 'visible',
        },
        writable: true,
      });
    });

    it('calls handler when the session stays invalidated across consecutive polls', async () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'invalidated',
      });
      mockGetFirebaseAuth.mockReturnValue({ currentUser: null });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      // A single invalidated read must never end a live session.
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(0);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(1);
      stop();
    });

    it('recovers from a single unauthorized read by force-refreshing the token and retrying', async () => {
      mockGetFirebaseAuth.mockReturnValue({
        currentUser: {
          getIdToken: jest.fn().mockResolvedValue('fresh-token'),
        },
      });
      mockGetSessionStatus
        .mockResolvedValueOnce({
          ok: false,
          error: 'invalidCredentials',
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 'active',
          sessionId: 'own-session',
        });
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          localStorage: { getItem: () => 'own-session' },
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);

      // The token refresh recovered the session — no sign-out.
      expect(mockGetSessionStatus).toHaveBeenCalledTimes(2);
      expect(handler).not.toHaveBeenCalled();
      stop();
    });

    it('does not sign out on a single unauthorized read but does after consecutive failures', async () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: false,
        error: 'invalidCredentials',
      });
      mockGetFirebaseAuth.mockReturnValue({ currentUser: null });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(0);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(1);
      stop();
    });

    it('never signs out when the forced refresh fails offline across many polls', async () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: false,
        error: 'invalidCredentials',
      });
      mockGetFirebaseAuth.mockReturnValue({
        currentUser: {
          getIdToken: jest
            .fn()
            .mockRejectedValue({ code: 'auth/network-request-failed' }),
        },
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      // A 401 read during an outage is ambiguous: the refresh cannot reach
      // Firebase, so it must never end the session no matter how long it lasts.
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).not.toHaveBeenCalled();
      stop();

      // Restore the baseline so sibling tests aren't affected by the leaked
      // mockReturnValue (clearAllMocks does not clear implementations).
      mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    });

    it('does not call handler on transient errors', () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: false,
        error: 'unexpectedError',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      jest.advanceTimersByTime(POLL_INTERVAL_MS);

      return Promise.resolve().then(() => {
        expect(handler).not.toHaveBeenCalled();
        stop();
      });
    });

    it('does not call handler when session is active', () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'active',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      jest.advanceTimersByTime(POLL_INTERVAL_MS);

      return Promise.resolve().then(() => {
        expect(handler).not.toHaveBeenCalled();
        stop();
      });
    });

    it('does not sign out on a single mismatched read but does when the takeover persists', async () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'active',
        sessionId: 'other-session',
      });
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          localStorage: { getItem: () => 'own-session' },
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(0);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(1);
      stop();
    });

    it('does not call handler when the active session is still this tab own', async () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'active',
        sessionId: 'own-session',
      });
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          localStorage: { getItem: () => 'own-session' },
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);

      return Promise.resolve().then(() => {
        expect(handler).not.toHaveBeenCalled();
        stop();
      });
    });

    it('does not sign out on a missing server session; it silently re-registers', async () => {
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });
      mockCheckSession.mockResolvedValue({
        ok: true,
        status: 'registered',
        sessionId: 'fresh-session',
      });
      const localStorage = {
        getItem: () => 'own-session',
        setItem: jest.fn(),
        removeItem: jest.fn(),
      };
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          localStorage,
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);

      expect(handler).toHaveBeenCalledTimes(0);
      expect(mockCheckSession).toHaveBeenCalled();
      expect(localStorage.setItem).toHaveBeenCalledWith(
        'everest.ownSession.user-123',
        expect.any(String),
      );

      // The session is now healthy again — subsequent polls never sign out.
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(0);
      stop();
    });

    it('never signs out on a missing session even when reclaims keep failing', async () => {
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });
      mockCheckSession.mockResolvedValue({
        ok: false,
        error: 'unexpectedError',
      });
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          localStorage: {
            getItem: () => 'own-session',
            setItem: jest.fn(),
            removeItem: jest.fn(),
          },
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(0);

      // A missing server document is NOT a sign-out signal, no matter how
      // often the best-effort reclaim fails.
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(0);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(0);
      stop();
    });

    it('does nothing on no session when no own session is recorded', async () => {
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          localStorage: { getItem: () => null },
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);

      expect(handler).not.toHaveBeenCalled();
      expect(mockCheckSession).not.toHaveBeenCalled();
      stop();
    });

    it('reclaims a missing session on a fresh boot (no signout)', async () => {
      // A brand-new boot whose server session doc is missing reports 'none'.
      // That is not a logout signal; the poll silently re-registers instead.
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });
      mockCheckSession.mockResolvedValue({
        ok: true,
        status: 'registered',
        sessionId: 'fresh-session',
      });
      const focusHandlerRef: { handler?: () => void } = {};
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: (event: string, handler: () => void) => {
            if (event === 'focus') {
              focusHandlerRef.handler = handler;
            }
          },
          removeEventListener: jest.fn(),
          localStorage: {
            getItem: () => 'own-session',
            setItem: jest.fn(),
            removeItem: jest.fn(),
          },
          sessionStorage: {
            setItem: jest.fn(),
            getItem: () => null,
            removeItem: jest.fn(),
          },
        },
        writable: true,
      });
      Object.defineProperty(global, 'document', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          visibilityState: 'visible',
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      focusHandlerRef.handler?.();
      await Promise.resolve();
      await Promise.resolve();

      expect(handler).not.toHaveBeenCalled();
      expect(mockCheckSession).toHaveBeenCalled();
      stop();
    });

    it('registers focus/visibility listeners so a backgrounded tab rechecks on return', () => {
      const windowAddSpy = jest.fn();
      const windowRemoveSpy = jest.fn();
      const documentAddSpy = jest.fn();
      const documentRemoveSpy = jest.fn();
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: windowAddSpy,
          removeEventListener: windowRemoveSpy,
        },
        writable: true,
      });
      Object.defineProperty(global, 'document', {
        value: {
          addEventListener: documentAddSpy,
          removeEventListener: documentRemoveSpy,
          visibilityState: 'visible',
        },
        writable: true,
      });

      const stop = startSessionStatusPolling('user-123', jest.fn());

      expect(windowAddSpy).toHaveBeenCalledWith('focus', expect.any(Function));
      expect(documentAddSpy).toHaveBeenCalledWith(
        'visibilitychange',
        expect.any(Function),
      );

      stop();

      expect(windowRemoveSpy).toHaveBeenCalledWith(
        'focus',
        expect.any(Function),
      );
      expect(documentRemoveSpy).toHaveBeenCalledWith(
        'visibilitychange',
        expect.any(Function),
      );
    });

    it('checks immediately when the tab regains focus', async () => {
      const focusHandlerRef: { handler?: () => void } = {};
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: (event: string, handler: () => void) => {
            if (event === 'focus') {
              focusHandlerRef.handler = handler;
            }
          },
          removeEventListener: jest.fn(),
        },
        writable: true,
      });
      Object.defineProperty(global, 'document', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          visibilityState: 'visible',
        },
        writable: true,
      });
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'invalidated',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      // The focus recheck happens immediately, but a single read is not enough
      // to conclude the session.
      focusHandlerRef.handler?.();
      await Promise.resolve();
      await Promise.resolve();

      expect(mockGetSessionStatus).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledTimes(0);

      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(1);
      stop();
    });

    it('fires a single status check when focus and visibility change together', async () => {
      const handlers: Record<string, (() => void) | undefined> = {};
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: (event: string, handler: () => void) => {
            handlers[event] = handler;
          },
          removeEventListener: jest.fn(),
        },
        writable: true,
      });
      Object.defineProperty(global, 'document', {
        value: {
          addEventListener: (event: string, handler: () => void) => {
            handlers[event] = handler;
          },
          removeEventListener: jest.fn(),
          visibilityState: 'visible',
        },
        writable: true,
      });
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'active',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      handlers.visibilitychange?.();
      handlers.focus?.();
      await Promise.resolve();
      await Promise.resolve();

      expect(mockGetSessionStatus).toHaveBeenCalledTimes(1);
      stop();
    });
  });

  describe('startHeartbeatPolling', () => {
    beforeEach(() => {
      Object.defineProperty(global, 'window', {
        value: { localStorage: { getItem: () => 'session-abc' } },
        writable: true,
      });
      mockSendHeartbeat.mockResolvedValue({ ok: true });
    });

    it('sends the heartbeat with the tab own sessionId', async () => {
      const stop = startHeartbeatPolling('user-123');

      await jest.advanceTimersByTimeAsync(60_000);

      expect(mockSendHeartbeat).toHaveBeenCalledWith('session-abc');
      stop();
    });

    it('does not send a heartbeat when the tab has no own session recorded', async () => {
      Object.defineProperty(global, 'window', {
        value: { localStorage: { getItem: () => null } },
        writable: true,
      });

      const stop = startHeartbeatPolling('user-123');

      await jest.advanceTimersByTimeAsync(60_000);

      expect(mockSendHeartbeat).not.toHaveBeenCalled();
      stop();
    });

    it('stops sending heartbeats when stopped', async () => {
      const stop = startHeartbeatPolling('user-123');

      stop();
      await jest.advanceTimersByTimeAsync(60_000);

      expect(mockSendHeartbeat).not.toHaveBeenCalled();
    });
  });
});
