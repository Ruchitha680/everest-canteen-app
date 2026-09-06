import {
  clearOwnSession,
  getOwnSession,
  markSessionInvalidated,
  storeOwnSession,
  subscribeToSessionInvalidation,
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

  describe('own-session helpers (per-tab sessionStorage)', () => {
    it('storeOwnSession writes to sessionStorage and clears the localStorage sentinel', () => {
      const sessionStorage = { setItem: jest.fn() };
      const localStorage = { removeItem: jest.fn() };
      Object.defineProperty(global, 'window', {
        value: { sessionStorage, localStorage },
        writable: true,
      });

      storeOwnSession('user-123', 'session-abc');

      expect(sessionStorage.setItem).toHaveBeenCalledWith(
        'everest.ownSession.user-123',
        'session-abc',
      );
      expect(localStorage.removeItem).toHaveBeenCalledWith(
        'everest.sessionInvalidated.user-123',
      );
    });

    it('getOwnSession reads the per-tab sessionStorage', async () => {
      Object.defineProperty(global, 'window', {
        value: {
          sessionStorage: { getItem: () => 'session-abc' },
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

    it('clearOwnSession removes the key from sessionStorage and localStorage', () => {
      const sessionStorage = { removeItem: jest.fn() };
      const localStorage = { removeItem: jest.fn() };
      Object.defineProperty(global, 'window', {
        value: { sessionStorage, localStorage },
        writable: true,
      });

      clearOwnSession('user-123');

      expect(sessionStorage.removeItem).toHaveBeenCalledWith(
        'everest.ownSession.user-123',
      );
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

      jest.advanceTimersByTime(30_000);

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

      jest.advanceTimersByTime(30_000);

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

      jest.advanceTimersByTime(30_000);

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

      jest.advanceTimersByTime(30_000);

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
          sessionStorage: { getItem: () => 'own-session' },
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(30_000);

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
          sessionStorage: { getItem: () => 'own-session' },
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(30_000);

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
          sessionStorage: { getItem: () => 'own-session' },
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(30_000);

      expect(handler).toHaveBeenCalledTimes(1);
      stop();
    });

    it('does nothing on no session when no own session is recorded', async () => {
      mockGetSessionStatus.mockResolvedValue({ ok: true, status: 'none' });
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          sessionStorage: { getItem: () => null },
        },
        writable: true,
      });

      const handler = jest.fn();
      const stop = startSessionStatusPolling('user-123', handler);

      await jest.advanceTimersByTimeAsync(30_000);

      expect(handler).not.toHaveBeenCalled();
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
        value: { sessionStorage: { getItem: () => 'session-abc' } },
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
        value: { sessionStorage: { getItem: () => null } },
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

  describe('subscribeToPageUnloadLogout', () => {
    function installPageHideEnv(
      holder: { handler?: (e: PageTransitionEvent) => void },
      overrides?: { ownSession?: string | null; signedIn?: boolean },
    ) {
      const addEventListener = jest.fn(
        (event: string, handler: (e: PageTransitionEvent) => void) => {
          if (event === 'pagehide') {
            holder.handler = handler;
          }
        },
      );
      const sessionStorage =
        overrides?.ownSession === undefined
          ? undefined
          : { getItem: () => overrides.ownSession };
      Object.defineProperty(global, 'window', {
        value: {
          addEventListener,
          removeEventListener: jest.fn(),
          ...(sessionStorage ? { sessionStorage } : {}),
        },
        writable: true,
      });
      const currentUser =
        overrides?.signedIn === false ? null : { uid: 'user-123' };
      mockGetFirebaseAuth.mockReturnValue({ currentUser });
    }

    it('sends the logout beacon with the tab own sessionId when it unloads', () => {
      const holder: { handler?: (e: PageTransitionEvent) => void } = {};
      installPageHideEnv(holder, { ownSession: 'session-abc' });

      const unsub = subscribeToPageUnloadLogout();

      holder.handler?.({ persisted: false } as PageTransitionEvent);

      expect(mockSendLogoutBeacon).toHaveBeenCalledWith('session-abc');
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
