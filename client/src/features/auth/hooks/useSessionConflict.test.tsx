import { act } from 'react';
import renderer from 'react-test-renderer';

import strings from '../../../constants/strings.json';

const mockCheckSession = jest.fn();
const mockGenerateSessionId = jest.fn();
const mockStoreOwnSession = jest.fn();
const mockMarkSessionInvalidated = jest.fn();
const mockClearOwnSession = jest.fn();
const mockGetDeviceFCMToken = jest.fn();
const mockGetDeviceId = jest.fn();

jest.mock('../../notifications/hooks/useFCMToken', () => ({
  getDeviceFCMToken: (...args: unknown[]) => mockGetDeviceFCMToken(...args),
}));

jest.mock('../services/deviceIdentity', () => ({
  getDeviceId: (...args: unknown[]) => mockGetDeviceId(...args),
}));

jest.mock('../services/sessionService', () => ({
  checkSession: (...args: unknown[]) => mockCheckSession(...args),
  invalidateSession: jest.fn(),
}));

jest.mock('../services/authService', () => ({
  generateSessionId: (...args: unknown[]) => mockGenerateSessionId(...args),
}));

jest.mock('../services/sessionTracker', () => ({
  storeOwnSession: (...args: unknown[]) => mockStoreOwnSession(...args),
  markSessionInvalidated: (...args: unknown[]) =>
    mockMarkSessionInvalidated(...args),
  clearOwnSession: (...args: unknown[]) => mockClearOwnSession(...args),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({
    currentUser: {
      uid: 'uid-1',
      getIdToken: () => Promise.resolve('fresh-token'),
    },
  }),
}));

import { useSessionConflict } from './useSessionConflict';
import type { SessionInvalidationResult } from '../types';

type HookState = ReturnType<typeof useSessionConflict>;

function createHarness() {
  let latest!: HookState;

  function Probe() {
    latest = useSessionConflict();
    return null;
  }

  const render = async () => {
    await act(async () => {
      renderer.create(<Probe />);
    });
  };

  return {
    get state() {
      return latest;
    },
    render,
    rerender: async () => {
      await act(async () => {});
    },
  };
}

describe('useSessionConflict', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetDeviceFCMToken.mockResolvedValue(null);
    mockGetDeviceId.mockResolvedValue('device-1');
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('initializes with default state', async () => {
    const harness = createHarness();
    await harness.render();

    expect(harness.state.isChecking).toBe(false);
    expect(harness.state.isInvalidating).toBe(false);
    expect(harness.state.conflictInfo).toBeNull();
    expect(harness.state.error).toBeNull();
  });

  describe('checkForConflict', () => {
    it('sets conflictInfo when conflict detected', async () => {
      mockCheckSession.mockResolvedValue({
        ok: true,
        status: 'conflict',
        sessionId: 'new-session',
        existingSession: {
          sessionId: 'old-session',
          createdAt: '2026-08-26T10:00:00.000Z',
          lastActiveAt: '2026-08-26T10:05:00.000Z',
        },
      });

      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.checkForConflict('new-session');
      });

      expect(harness.state.conflictInfo).toEqual({
        sessionId: 'old-session',
        createdAt: '2026-08-26T10:00:00.000Z',
        lastActiveAt: '2026-08-26T10:05:00.000Z',
      });
      expect(mockClearOwnSession).not.toHaveBeenCalled();
    });

    it('sets error when check fails', async () => {
      mockCheckSession.mockResolvedValue({
        ok: false,
        error: 'unexpectedError',
      });

      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.checkForConflict('session-123');
      });

      expect(harness.state.error).toBe(strings.auth.session.checkFailed);
    });

    it('does not set conflictInfo when no conflict', async () => {
      mockCheckSession.mockResolvedValue({
        ok: true,
        status: 'registered',
        sessionId: 'session-123',
      });

      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.checkForConflict('session-123');
      });

      expect(harness.state.conflictInfo).toBeNull();
    });
  });

  describe('continueHere', () => {
    const conflictResponse = {
      ok: true,
      status: 'conflict',
      sessionId: 'new-session',
      existingSession: {
        sessionId: 'old-session',
        createdAt: '2026-08-26T10:00:00.000Z',
        lastActiveAt: '2026-08-26T10:05:00.000Z',
      },
    };

    it('takes over the session atomically, stores it, and clears conflict', async () => {
      mockGenerateSessionId.mockReturnValue('takeover-session');
      mockCheckSession
        .mockResolvedValueOnce(conflictResponse)
        .mockResolvedValueOnce({
          ok: true,
          status: 'registered',
          sessionId: 'takeover-session',
        });

      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.checkForConflict('new-session');
      });

      await act(async () => {
        const result = await harness.state.continueHere();
        expect(result.ok).toBe(true);
      });

      expect(mockCheckSession).toHaveBeenLastCalledWith(
        expect.objectContaining({
          takeover: true,
          sessionId: 'takeover-session',
        }),
      );
      expect(mockStoreOwnSession).toHaveBeenCalledWith(
        'uid-1',
        'takeover-session',
      );
      expect(mockMarkSessionInvalidated).toHaveBeenCalled();
      expect(harness.state.conflictInfo).toBeNull();
    });

    it('does not wait longer than the FCM bound when the token read stalls', async () => {
      jest.useFakeTimers();
      mockGetDeviceFCMToken.mockReturnValue(new Promise(() => {}));
      mockGenerateSessionId.mockReturnValue('takeover-session');
      mockCheckSession.mockResolvedValue({
        ok: true,
        status: 'registered',
        sessionId: 'takeover-session',
      });

      const harness = createHarness();
      await harness.render();

      act(() => {
        harness.state.setConflictInfo(conflictResponse.existingSession);
      });

      let continuePromise!: Promise<SessionInvalidationResult>;
      act(() => {
        continuePromise = harness.state.continueHere();
      });

      await act(async () => {
        jest.advanceTimersByTime(5_001);
        const r = await continuePromise;
        expect(r.ok).toBe(true);
      });

      expect(mockCheckSession).toHaveBeenCalledWith(
        expect.objectContaining({ takeover: true }),
      );
      expect(mockStoreOwnSession).toHaveBeenCalledWith(
        'uid-1',
        'takeover-session',
      );
    });

    it('sets error when takeover fails', async () => {
      mockGenerateSessionId.mockReturnValue('takeover-session');
      mockCheckSession
        .mockResolvedValueOnce(conflictResponse)
        .mockResolvedValueOnce({ ok: false, error: 'unexpectedError' })
        .mockResolvedValueOnce({ ok: false, error: 'unexpectedError' });

      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.checkForConflict('new-session');
      });

      await act(async () => {
        await harness.state.continueHere();
      });

      expect(harness.state.error).toBe(strings.auth.session.invalidationFailed);
    });

    it('retries takeover with a fresh token when the first attempt fails', async () => {
      mockGenerateSessionId.mockReturnValue('takeover-session');
      mockCheckSession
        .mockResolvedValueOnce(conflictResponse)
        .mockResolvedValueOnce({ ok: false, error: 'unexpectedError' })
        .mockResolvedValueOnce({
          ok: true,
          status: 'registered',
          sessionId: 'takeover-session',
        });

      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.checkForConflict('new-session');
      });

      await act(async () => {
        const result = await harness.state.continueHere();
        expect(result.ok).toBe(true);
      });

      expect(mockCheckSession).toHaveBeenLastCalledWith(
        expect.objectContaining({
          takeover: true,
          sessionId: 'takeover-session',
        }),
      );
      expect(mockStoreOwnSession).toHaveBeenCalledWith(
        'uid-1',
        'takeover-session',
      );
      expect(harness.state.error).toBeNull();
      expect(harness.state.conflictInfo).toBeNull();
    });
  });

  describe('goBack', () => {
    it('just closes the prompt without signing out or calling the server', async () => {
      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.goBack();
      });

      expect(mockCheckSession).not.toHaveBeenCalled();
      expect(mockStoreOwnSession).not.toHaveBeenCalled();
      expect(mockClearOwnSession).not.toHaveBeenCalled();
      expect(harness.state.conflictInfo).toBeNull();
    });
  });

  describe('reset', () => {
    it('clears all state', async () => {
      mockCheckSession.mockResolvedValue({
        ok: true,
        status: 'conflict',
        sessionId: 'new-session',
        existingSession: {
          sessionId: 'old-session',
          createdAt: '2026-08-26T10:00:00.000Z',
          lastActiveAt: '2026-08-26T10:05:00.000Z',
        },
      });

      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.checkForConflict('new-session');
      });

      expect(harness.state.conflictInfo).not.toBeNull();

      act(() => {
        harness.state.reset();
      });

      expect(harness.state.conflictInfo).toBeNull();
      expect(harness.state.error).toBeNull();
    });
  });
});
