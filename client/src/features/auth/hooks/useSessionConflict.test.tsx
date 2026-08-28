import { act } from 'react';
import renderer from 'react-test-renderer';

import strings from '../../../constants/strings.json';

const mockCheckSession = jest.fn();
const mockInvalidateSession = jest.fn();
const mockSignOutLocally = jest.fn();

jest.mock('../services/sessionService', () => ({
  checkSession: (...args: unknown[]) => mockCheckSession(...args),
  invalidateSession: (...args: unknown[]) => mockInvalidateSession(...args),
}));

jest.mock('../services/authService', () => ({
  signOutLocally: (...args: unknown[]) => mockSignOutLocally(...args),
}));

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({ currentUser: null }),
}));

import { useSessionConflict } from './useSessionConflict';

type HookState = ReturnType<typeof useSessionConflict>;

function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void } {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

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
    it('invalidates the old session and clears conflict', async () => {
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

      mockInvalidateSession.mockResolvedValue({
        ok: true,
        sessionId: 'old-session',
      });

      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.checkForConflict('new-session');
      });

      expect(harness.state.conflictInfo).not.toBeNull();

      await act(async () => {
        await harness.state.continueHere();
      });

      expect(mockInvalidateSession).toHaveBeenCalledWith({
        sessionId: 'old-session',
      });
      expect(harness.state.conflictInfo).toBeNull();
    });

    it('sets error when invalidation fails', async () => {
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

      mockInvalidateSession.mockResolvedValue({
        ok: false,
        error: 'unexpectedError',
      });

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
  });

  describe('goBack', () => {
    it('signs out of Firebase locally (not via server logout) and clears conflict', async () => {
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

      mockSignOutLocally.mockResolvedValue();

      const harness = createHarness();
      await harness.render();

      await act(async () => {
        await harness.state.checkForConflict('new-session');
      });

      await act(async () => {
        await harness.state.goBack();
      });

      expect(mockSignOutLocally).toHaveBeenCalled();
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
