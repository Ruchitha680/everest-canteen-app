import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  clearOwnSession,
  getOwnSession,
  hasInvalidationSignal,
  hasSignedOutSignal,
  markSessionInvalidated,
  markSessionSignedOut,
  POLL_INTERVAL_MS,
  startAppStateHeartbeat,
  storeOwnSession,
  subscribeToSessionInvalidation,
  subscribeToSessionSignedOut,
  startSessionStatusPolling,
} from './sessionTracker';

const mockAppStateHolder: {
  handler?: (status: string) => void;
  remove: jest.Mock;
} = { remove: jest.fn() };

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: {
    addEventListener: (event: string, handler: (status: string) => void) => {
      if (event === 'change') {
        mockAppStateHolder.handler = handler;
      }
      return { remove: mockAppStateHolder.remove };
    },
  },
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({}),
}));

jest.mock('./sessionService', () => ({
  getSessionStatus: jest.fn(),
  sendHeartbeat: jest.fn(),
  checkSession: jest.fn(),
}));

import { getSessionStatus, sendHeartbeat } from './sessionService';

const mockGetSessionStatus = jest.mocked(getSessionStatus);
const mockSendHeartbeat = jest.mocked(sendHeartbeat);

describe('sessionTracker (native)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    AsyncStorage.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('storeOwnSession persists the sessionId to AsyncStorage', async () => {
    storeOwnSession('user-123', 'session-abc');

    await expect(
      AsyncStorage.getItem('everest.ownSession.user-123'),
    ).resolves.toBe('session-abc');
  });

  it('getOwnSession reads the persisted sessionId', async () => {
    storeOwnSession('user-123', 'session-abc');

    await expect(getOwnSession('user-123')).resolves.toBe('session-abc');
  });

  it('clearOwnSession removes the persisted sessionId', async () => {
    storeOwnSession('user-123', 'session-abc');
    clearOwnSession('user-123');

    await expect(getOwnSession('user-123')).resolves.toBeNull();
  });

  it('hasSignedOutSignal is false off web (no shared storage)', () => {
    expect(hasSignedOutSignal('user-123')).toBe(false);
  });

  it('hasInvalidationSignal is false off web (no shared storage)', () => {
    expect(hasInvalidationSignal('user-123')).toBe(false);
  });

  it('polling signs out only after the mismatch persists across consecutive polls', async () => {
    storeOwnSession('user-123', 'phone-session');
    mockGetSessionStatus.mockResolvedValue({
      ok: true,
      status: 'active',
      sessionId: 'web-session',
    });

    const handler = jest.fn();
    const stop = startSessionStatusPolling('user-123', handler);

    await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    expect(handler).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
    expect(handler).toHaveBeenCalledTimes(1);
    stop();
  });

  it('polling does not sign out while this device owns the active session', async () => {
    storeOwnSession('user-123', 'phone-session');
    mockGetSessionStatus.mockResolvedValue({
      ok: true,
      status: 'active',
      sessionId: 'phone-session',
    });

    const handler = jest.fn();
    const stop = startSessionStatusPolling('user-123', handler);

    await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS);

    expect(handler).not.toHaveBeenCalled();
    stop();
  });

  it('web-only invalidation marking is a safe no-op off web', () => {
    expect(() => markSessionInvalidated()).not.toThrow();
    expect(() => markSessionSignedOut()).not.toThrow();
  });

  it('web-only session subscriptions are no-ops off web', () => {
    const stopInvalidation = subscribeToSessionInvalidation(
      'user-123',
      jest.fn(),
    );
    const stopSignedOut = subscribeToSessionSignedOut('user-123', jest.fn());

    stopInvalidation();
    stopSignedOut();
  });

  it('getOwnSession tolerates a failing platform cache', async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(
      new Error('cache offline'),
    );

    await expect(getOwnSession('user-123')).resolves.toBeNull();
  });

  it('startAppStateHeartbeat is a no-op when AppState is unavailable', () => {
    const stop = startAppStateHeartbeat('user-123');
    stop();
  });

  it('sends a heartbeat when the app becomes active', async () => {
    storeOwnSession('user-123', 'phone-session');
    await expect(getOwnSession('user-123')).resolves.toBe('phone-session');
    mockSendHeartbeat.mockResolvedValue({ ok: true });

    const stop = startAppStateHeartbeat('user-123');

    expect(mockAppStateHolder.handler).toBeDefined();
    mockAppStateHolder.handler?.('active');
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(mockSendHeartbeat).toHaveBeenCalledWith('phone-session');
    stop();
    expect(mockAppStateHolder.remove).toHaveBeenCalledTimes(1);
  });

  it('does not send a heartbeat for inactive app states', async () => {
    storeOwnSession('user-123', 'phone-session');

    const stop = startAppStateHeartbeat('user-123');

    mockAppStateHolder.handler?.('background');
    mockAppStateHolder.handler?.('inactive');
    await Promise.resolve();

    expect(mockSendHeartbeat).not.toHaveBeenCalled();
    stop();
  });
});
