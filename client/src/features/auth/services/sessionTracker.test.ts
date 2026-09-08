import {
  clearOwnSession,
  consumeSameTabReloadMarker,
  getOwnSession,
  hasInvalidationSignal,
  hasSignedOutSignal,
  markSessionInvalidated,
  markSessionSignedOut,
  POLL_INTERVAL_MS,
  storeOwnSession,
  subscribeToSessionInvalidation,
  subscribeToSessionSignedOut,
  subscribeToPageUnloadLogout,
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
  getSessionStatus: jest.fn(),
  sendHeartbeat: jest.fn(),
  sendLogoutBeacon: jest.fn(),
}));

import {
  getSessionStatus,
  sendHeartbeat,
  sendLogoutBeacon,
} from './sessionService';

const mockGetSessionStatus = jest.mocked(getSessionStatus);
const mockSendHeartbeat = jest.mocked(sendHeartbeat);
const mockSendLogoutBeacon = jest.mocked(sendLogoutBeacon);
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

    it('calls handler when session is invalidated', () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'invalidated',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      jest.advanceTimersByTime(POLL_INTERVAL_MS);

      return Promise.resolve().then(() => {
        expect(handler).toHaveBeenCalledTimes(1);
        stop();
      });
    });

    it('calls handler when the status read is rejected as unauthorized (revoked token)', () => {
      mockGetSessionStatus.mockResolvedValue({
        ok: false,
        error: 'invalidCredentials',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      jest.advanceTimersByTime(POLL_INTERVAL_MS);

      return Promise.resolve().then(() => {
        expect(handler).toHaveBeenCalledTimes(1);
        stop();
      });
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

    it('calls handler when the active session belongs to another login (different sessionId)', async () => {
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

    it('ends the session when the server reports no session but this tab holds one', async () => {
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });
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

      expect(handler).toHaveBeenCalledTimes(1);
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
      stop();
    });

    it('endures a transient none during the reclaim grace after a same-tab reload', async () => {
      // The previous page's pagehide left the same-tab reload marker because
      // its logout beacon deleted the shared server session; this freshly
      // booted tab reclaims it. A status read that lands within the grace (e.g.
      // the focus/visibility recheck) must not sign the member out.
      const stored: Record<string, string> = {
        'everest.sameTabReload.': String(Date.now()),
      };
      const sessionStorage = {
        setItem: (key: string, value: string) => {
          stored[key] = value;
        },
        getItem: (key: string) => stored[key] ?? null,
        removeItem: (key: string) => {
          delete stored[key];
        },
      };
      const focusHandlerRef: { handler?: () => void } = {};
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: (event: string, handler: () => void) => {
            if (event === 'focus') {
              focusHandlerRef.handler = handler;
            }
          },
          removeEventListener: jest.fn(),
          localStorage: { getItem: () => 'own-session' },
          sessionStorage,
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
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      // The reclaim is still in flight: the first check sees 'none' but stays
      // silent within the grace window.
      focusHandlerRef.handler?.();
      await Promise.resolve();
      await Promise.resolve();
      expect(handler).not.toHaveBeenCalled();

      // Once the grace elapses, a still-absent server session is a real
      // sign-out signal again.
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
      expect(handler).toHaveBeenCalledTimes(1);
      stop();
    });

    it('still signs out immediately when status is invalidated during the reclaim grace', async () => {
      // The grace only masks the transient 'none' produced by the reload's own
      // beacon; a genuine invalidation must never be deferred.
      const stored: Record<string, string> = {
        'everest.sameTabReload.': String(Date.now()),
      };
      const focusHandlerRef: { handler?: () => void } = {};
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: (event: string, handler: () => void) => {
            if (event === 'focus') {
              focusHandlerRef.handler = handler;
            }
          },
          removeEventListener: jest.fn(),
          localStorage: { getItem: () => 'own-session' },
          sessionStorage: {
            setItem: (key: string, value: string) => {
              stored[key] = value;
            },
            getItem: (key: string) => stored[key] ?? null,
            removeItem: (key: string) => {
              delete stored[key];
            },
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
      mockGetSessionStatus.mockResolvedValue({
        ok: true,
        status: 'invalidated',
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      focusHandlerRef.handler?.();
      await Promise.resolve();
      await Promise.resolve();

      expect(handler).toHaveBeenCalledTimes(1);
      stop();
    });

    it('signs out on an immediate none when no same-tab reload marker is present', async () => {
      // A brand-new boot with no reload marker means the 'none' is a real
      // missing session — no grace is granted.
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });
      const focusHandlerRef: { handler?: () => void } = {};
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: (event: string, handler: () => void) => {
            if (event === 'focus') {
              focusHandlerRef.handler = handler;
            }
          },
          removeEventListener: jest.fn(),
          localStorage: { getItem: () => 'own-session' },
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

      expect(handler).toHaveBeenCalledTimes(1);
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

      focusHandlerRef.handler?.();
      await Promise.resolve();
      await Promise.resolve();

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

  describe('consumeSameTabReloadMarker', () => {
    it('reports and clears a marker left by the previous page', () => {
      const stored: Record<string, string> = {
        'everest.sameTabReload.': String(Date.now()),
      };
      const storage = {
        getItem: (key: string) => stored[key] ?? null,
        removeItem: (key: string) => {
          delete stored[key];
        },
      };
      Object.defineProperty(global, 'window', {
        value: { sessionStorage: storage },
        writable: true,
      });

      expect(consumeSameTabReloadMarker()).toBe(true);
      expect(stored['everest.sameTabReload.']).toBeUndefined();
      expect(consumeSameTabReloadMarker()).toBe(false);
    });

    it('returns false when no marker was left', () => {
      Object.defineProperty(global, 'window', {
        value: {
          sessionStorage: {
            getItem: () => null,
            removeItem: jest.fn(),
          },
        },
        writable: true,
      });

      expect(consumeSameTabReloadMarker()).toBe(false);
    });

    it('returns false when sessionStorage is unavailable', () => {
      Object.defineProperty(global, 'window', {
        value: {},
        writable: true,
      });

      expect(consumeSameTabReloadMarker()).toBe(false);
    });
  });

  describe('subscribeToPageUnloadLogout', () => {
    function installPageHideEnv(
      holder: {
        handler?: (e: PageTransitionEvent) => void;
        sessionStorage?: {
          setItem: jest.Mock;
          getItem: jest.Mock;
          removeItem: jest.Mock;
        };
      },
      overrides?: {
        ownSession?: string | null;
        signedIn?: boolean;
        siblingTab?: boolean;
      },
    ) {
      const stored: Record<string, string> = {};
      if (overrides?.siblingTab) {
        stored['everest.sessionTab.sibling'] = 'user-123';
      }
      const addEventListener = jest.fn(
        (event: string, handler: (e: PageTransitionEvent) => void) => {
          if (event === 'pagehide') {
            holder.handler = handler;
          }
        },
      );
      const sessionStorage = {
        // jsdom starts with a real Storage; mirror shared state so the marker
        // written at pagehide is observable.
        setItem: jest.fn((key: string, value: string) => {
          stored[key] = value;
        }),
        getItem: jest.fn((key: string) => stored[key] ?? null),
        removeItem: jest.fn((key: string) => {
          delete stored[key];
        }),
      };
      holder.sessionStorage = sessionStorage;
      const localStorage = {
        getItem: (key: string) =>
          overrides?.ownSession === undefined
            ? undefined
            : ownSessionRead(overrides.ownSession, key),
        setItem: (key: string, value: string) => {
          stored[key] = value;
        },
        removeItem: (key: string) => {
          delete stored[key];
        },
        get length() {
          return Object.keys(stored).length;
        },
        key: (index: number) => Object.keys(stored)[index] ?? null,
      };
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener,
          removeEventListener: jest.fn(),
          localStorage,
          sessionStorage,
        },
        writable: true,
      });
      const currentUser =
        overrides?.signedIn === false ? null : { uid: 'user-123' };
      mockGetFirebaseAuth.mockReturnValue({ currentUser });
    }

    function ownSessionRead(
      value: string | null | undefined,
      key: string,
    ): string | null | undefined {
      if (key === 'everest.ownSession.user-123') {
        return value ?? null;
      }
      return undefined;
    }

    it('sends the logout beacon when the last signed-in tab closes', () => {
      const holder: { handler?: (e: PageTransitionEvent) => void } = {};
      installPageHideEnv(holder, { ownSession: 'session-abc' });

      const unsub = subscribeToPageUnloadLogout();

      holder.handler?.({ persisted: false } as PageTransitionEvent);

      expect(mockSendLogoutBeacon).toHaveBeenCalledWith('session-abc');
      unsub();
    });

    it('leaves a same-tab reload marker when the beacon fires', () => {
      const holder: {
        handler?: (e: PageTransitionEvent) => void;
        sessionStorage?: {
          setItem: jest.Mock;
          getItem: jest.Mock;
          removeItem: jest.Mock;
        };
      } = {};
      installPageHideEnv(holder, { ownSession: 'session-abc' });

      const unsub = subscribeToPageUnloadLogout();

      holder.handler?.({ persisted: false } as PageTransitionEvent);

      expect(holder.sessionStorage?.setItem).toHaveBeenCalledWith(
        'everest.sameTabReload.',
        expect.any(String),
      );
      unsub();
    });

    it('does not leave the marker when a sibling tab is still open', () => {
      const holder: {
        handler?: (e: PageTransitionEvent) => void;
        sessionStorage?: {
          setItem: jest.Mock;
          getItem: jest.Mock;
          removeItem: jest.Mock;
        };
      } = {};
      installPageHideEnv(holder, {
        ownSession: 'session-abc',
        siblingTab: true,
      });

      const unsub = subscribeToPageUnloadLogout();

      holder.handler?.({ persisted: false } as PageTransitionEvent);

      expect(mockSendLogoutBeacon).not.toHaveBeenCalled();
      expect(holder.sessionStorage?.setItem).not.toHaveBeenCalledWith(
        'everest.sameTabReload.',
        expect.any(String),
      );
      unsub();
    });

    it('does not fire the beacon while a sibling tab is still open', () => {
      const holder: { handler?: (e: PageTransitionEvent) => void } = {};
      installPageHideEnv(holder, {
        ownSession: 'session-abc',
        siblingTab: true,
      });

      const unsub = subscribeToPageUnloadLogout();

      holder.handler?.({ persisted: false } as PageTransitionEvent);

      expect(mockSendLogoutBeacon).not.toHaveBeenCalled();
      unsub();
    });

    it('does not fire the beacon when the tab holds no own session', () => {
      const holder: { handler?: (e: PageTransitionEvent) => void } = {};
      installPageHideEnv(holder, { ownSession: null });

      const unsub = subscribeToPageUnloadLogout();

      holder.handler?.({ persisted: false } as PageTransitionEvent);

      expect(mockSendLogoutBeacon).not.toHaveBeenCalled();
      unsub();
    });

    it('does not fire the beacon without a signed-in user', () => {
      const holder: { handler?: (e: PageTransitionEvent) => void } = {};
      installPageHideEnv(holder, {
        ownSession: 'session-abc',
        signedIn: false,
      });

      const unsub = subscribeToPageUnloadLogout();

      holder.handler?.({ persisted: false } as PageTransitionEvent);

      expect(mockSendLogoutBeacon).not.toHaveBeenCalled();
      unsub();
    });

    it('skips the beacon for a bfcache restore', () => {
      const holder: { handler?: (e: PageTransitionEvent) => void } = {};
      installPageHideEnv(holder, { ownSession: 'session-abc' });

      const unsub = subscribeToPageUnloadLogout();

      holder.handler?.({ persisted: true } as PageTransitionEvent);

      expect(mockSendLogoutBeacon).not.toHaveBeenCalled();
      unsub();
    });

    it('removes the listener when unsubscribed', () => {
      const addEventListener = jest.fn();
      const removeEventListener = jest.fn();
      Object.defineProperty(global, 'window', {
        value: { addEventListener, removeEventListener },
        writable: true,
      });

      const unsub = subscribeToPageUnloadLogout();
      unsub();

      expect(addEventListener).toHaveBeenCalledWith(
        'pagehide',
        expect.any(Function),
      );
      expect(removeEventListener).toHaveBeenCalledWith(
        'pagehide',
        expect.any(Function),
      );
    });
  });
});
