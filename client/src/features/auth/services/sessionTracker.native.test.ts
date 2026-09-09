import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  clearOwnSession,
  getOwnSession,
  hasInvalidationSignal,
  hasSignedOutSignal,
  POLL_INTERVAL_MS,
  storeOwnSession,
  startSessionStatusPolling,
} from './sessionTracker';

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({}),
}));

jest.mock('./sessionService', () => ({
  getSessionStatus: jest.fn(),
}));

import { getSessionStatus } from './sessionService';

const mockGetSessionStatus = jest.mocked(getSessionStatus);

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
});
