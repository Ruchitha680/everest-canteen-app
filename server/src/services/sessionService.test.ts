import {
  checkSession,
  invalidateExistingSession,
  invalidateOnPasswordReset,
  logoutSession,
  getSessionStatus,
  getActiveSessionFcmToken,
  SessionNotFoundError,
} from './sessionService';

jest.mock('../models/sessionModel', () => ({
  getSession: jest.fn(),
  invalidateSession: jest.fn(),
  deleteSession: jest.fn(),
  updateSessionFcmToken: jest.fn(),
}));

jest.mock('../config/firebase', () => {
  const runTransaction = jest.fn();
  const doc = jest.fn();
  return {
    getCanteenFirestore: () => ({ runTransaction, doc }),
    ensureFirebaseAdminApp: jest.fn(),
  };
});

const mockGetUserByEmail = jest.fn();
const mockRevokeRefreshTokens = jest.fn();

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({
    getUserByEmail: mockGetUserByEmail,
    revokeRefreshTokens: mockRevokeRefreshTokens,
  }),
}));

import { getCanteenFirestore } from '../config/firebase';

const mockRunTransaction = jest.mocked(
  getCanteenFirestore().runTransaction as jest.Mock,
);
const mockTxDoc = jest.mocked(getCanteenFirestore().doc as jest.Mock);

import {
  getSession,
  invalidateSession,
  deleteSession,
} from '../models/sessionModel';

const mockGetSession = jest.mocked(getSession);
const mockInvalidateSession = jest.mocked(invalidateSession);
const mockDeleteSession = jest.mocked(deleteSession);

function createSessionDoc(
  overrides: Partial<{
    uid: string;
    sessionId: string;
    createdAt: string;
    lastActiveAt: string;
    invalidatedAt: string | null;
    email: string;
    activeFcmToken: string;
  }> = {},
) {
  return {
    uid: 'user-uid-1',
    sessionId: 'session-123',
    createdAt: '2026-08-26T10:00:00.000Z',
    lastActiveAt: '2026-08-26T10:05:00.000Z',
    invalidatedAt: null,
    deviceInfo: { platform: 'web' as const },
    email: 'user@everest.engineering',
    ...overrides,
  };
}

describe('sessionService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function setupTx(snapshot: { exists: boolean; data?: () => unknown }) {
    const set = jest.fn();
    mockRunTransaction.mockImplementation(async (mutator) =>
      mutator({
        get: jest.fn().mockResolvedValue(snapshot),
        set,
      }),
    );
    mockTxDoc.mockReturnValue({});
    return { set };
  }

  describe('checkSession (takeover)', () => {
    it('registers as active regardless of a prior active session', async () => {
      const { set } = setupTx({
        exists: true,
        data: () => ({ sessionId: 'old-session' }),
      });

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
        takeover: true,
      });

      expect(result.status).toBe('registered');
      expect(result.sessionId).toBe('new-session');
      expect(mockTxDoc).toHaveBeenCalledWith('sessions/user-uid-1');
      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          sessionId: 'new-session',
          replacedSessionId: 'old-session',
          invalidatedAt: null,
        }),
      );
      // The non-takeover model path must not run.
      expect(mockGetSession).not.toHaveBeenCalled();
    });

    it('records no replacedSessionId when no prior session existed', async () => {
      const { set } = setupTx({ exists: false });

      await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
        takeover: true,
      });

      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          sessionId: 'new-session',
          replacedSessionId: null,
        }),
      );
    });

    it('stores activeFcmToken during takeover when fcmToken is provided', async () => {
      const { set } = setupTx({ exists: false });

      await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
        takeover: true,
        fcmToken: 'fcm-token-xyz',
      });

      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ activeFcmToken: 'fcm-token-xyz' }),
      );
    });
  });

  describe('checkSession', () => {
    it('registers new session atomically when none exists', async () => {
      const { set } = setupTx({ exists: false });

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(result.status).toBe('registered');
      expect(result.sessionId).toBe('new-session');
      expect(mockTxDoc).toHaveBeenCalledWith('sessions/user-uid-1');
      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          sessionId: 'new-session',
          invalidatedAt: null,
          email: 'user@everest.engineering',
        }),
      );
      expect(mockGetSession).not.toHaveBeenCalled();
    });

    it('registers new session when existing session is invalidated', async () => {
      const { set } = setupTx({
        exists: true,
        data: () => ({
          sessionId: 'old-session',
          invalidatedAt: '2026-08-26T09:00:00.000Z',
        }),
      });

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(result.status).toBe('registered');
      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ sessionId: 'new-session' }),
      );
    });

    it('returns conflict when active session exists', async () => {
      const { set } = setupTx({
        exists: true,
        data: () => ({
          sessionId: 'session-123',
          createdAt: new Date(Date.now() - 60_000).toISOString(),
          lastActiveAt: new Date(Date.now() - 1_000).toISOString(),
          invalidatedAt: null,
        }),
      });

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(result.status).toBe('conflict');
      expect(result.existingSession?.sessionId).toBe('session-123');
      expect(set).not.toHaveBeenCalled();
    });

    it('claims the active session silently when the same device re-enters', async () => {
      const { set } = setupTx({
        exists: true,
        data: () => ({
          sessionId: 'session-123',
          createdAt: new Date(Date.now() - 60_000).toISOString(),
          lastActiveAt: new Date(Date.now() - 1_000).toISOString(),
          invalidatedAt: null,
          deviceInfo: { platform: 'web' as const, deviceId: 'device-abc' },
        }),
      });

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
        deviceInfo: { platform: 'web', deviceId: 'device-abc' },
      });

      expect(result.status).toBe('registered');
      expect(result.sessionId).toBe('new-session');
      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ sessionId: 'new-session' }),
      );
    });

    it('still reports a conflict across different devices', async () => {
      const { set } = setupTx({
        exists: true,
        data: () => ({
          sessionId: 'session-123',
          createdAt: new Date(Date.now() - 60_000).toISOString(),
          lastActiveAt: new Date(Date.now() - 1_000).toISOString(),
          invalidatedAt: null,
          deviceInfo: { platform: 'web' as const, deviceId: 'device-abc' },
        }),
      });

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
        deviceInfo: { platform: 'android', deviceId: 'device-xyz' },
      });

      expect(result.status).toBe('conflict');
      expect(result.existingSession?.sessionId).toBe('session-123');
      expect(set).not.toHaveBeenCalled();
    });

    it('registers new session (no conflict) when existing session is stale', async () => {
      const { set } = setupTx({
        exists: true,
        data: () => ({
          sessionId: 'old-session',
          createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
          lastActiveAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
          invalidatedAt: null,
        }),
      });

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(result.status).toBe('registered');
      expect(result.sessionId).toBe('new-session');
      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ sessionId: 'new-session' }),
      );
    });

    it('treats a session without a heartbeat for 7 minutes as stale, not a conflict', async () => {
      const { set } = setupTx({
        exists: true,
        data: () => ({
          sessionId: 'old-session',
          createdAt: new Date(Date.now() - 7 * 60 * 1000).toISOString(),
          lastActiveAt: new Date(Date.now() - 7 * 60 * 1000).toISOString(),
          invalidatedAt: null,
        }),
      });

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(result.status).toBe('registered');
      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ sessionId: 'new-session' }),
      );
    });

    it('stores activeFcmToken when fcmToken is provided', async () => {
      const { set } = setupTx({ exists: false });

      await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
        fcmToken: 'fcm-token-abc',
      });

      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ activeFcmToken: 'fcm-token-abc' }),
      );
    });

    it('omits activeFcmToken when fcmToken is not provided', async () => {
      const { set } = setupTx({ exists: false });

      await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.not.objectContaining({ activeFcmToken: expect.anything() }),
      );
    });

    it('registers new session when existing session lacks a lastActiveAt', async () => {
      const { set } = setupTx({
        exists: true,
        data: () => ({
          sessionId: 'old-session',
          createdAt: '2026-08-26T10:00:00.000Z',
          invalidatedAt: null,
        }),
      });

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(result.status).toBe('registered');
      expect(set).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ sessionId: 'new-session' }),
      );
    });
  });

  describe('invalidateExistingSession', () => {
    it('invalidates an active session', async () => {
      mockGetSession.mockResolvedValue(createSessionDoc());
      mockInvalidateSession.mockResolvedValue({
        invalidatedAt: '2026-08-26T10:10:00.000Z',
      });

      const result = await invalidateExistingSession(
        'user-uid-1',
        'session-123',
      );

      expect(result.invalidatedAt).toBe('2026-08-26T10:10:00.000Z');
      expect(mockInvalidateSession).toHaveBeenCalledWith('user-uid-1');
    });

    it('returns existing invalidatedAt if already invalidated', async () => {
      mockGetSession.mockResolvedValue(
        createSessionDoc({
          invalidatedAt: '2026-08-26T09:00:00.000Z',
        }),
      );

      const result = await invalidateExistingSession(
        'user-uid-1',
        'session-123',
      );

      expect(result.invalidatedAt).toBe('2026-08-26T09:00:00.000Z');
      expect(mockInvalidateSession).not.toHaveBeenCalled();
    });

    it('throws SessionNotFoundError when session does not exist', async () => {
      mockGetSession.mockResolvedValue(null);

      await expect(
        invalidateExistingSession('user-uid-1', 'session-123'),
      ).rejects.toThrow(SessionNotFoundError);
    });

    it('throws SessionNotFoundError when sessionId does not match', async () => {
      mockGetSession.mockResolvedValue(createSessionDoc());

      await expect(
        invalidateExistingSession('user-uid-1', 'wrong-session'),
      ).rejects.toThrow(SessionNotFoundError);
    });
  });

  describe('logoutSession', () => {
    it('deletes the session and returns info when the sessionId matches', async () => {
      mockGetSession.mockResolvedValue(createSessionDoc());
      mockDeleteSession.mockResolvedValue(true);

      const result = await logoutSession('user-uid-1', 'session-123');

      expect(result.sessionId).toBe('session-123');
      expect(result.invalidatedAt).toBeDefined();
      expect(mockDeleteSession).toHaveBeenCalledWith('user-uid-1');
    });

    it('refuses to delete a session owned by another login', async () => {
      mockGetSession.mockResolvedValue(createSessionDoc());

      await expect(
        logoutSession('user-uid-1', 'session-other'),
      ).rejects.toThrow(SessionNotFoundError);
      expect(mockDeleteSession).not.toHaveBeenCalled();
    });

    it('refuses to delete when no sessionId is provided', async () => {
      mockGetSession.mockResolvedValue(createSessionDoc());

      await expect(logoutSession('user-uid-1')).rejects.toThrow(
        SessionNotFoundError,
      );
      expect(mockDeleteSession).not.toHaveBeenCalled();
    });

    it('throws SessionNotFoundError when no session exists', async () => {
      mockGetSession.mockResolvedValue(null);

      await expect(logoutSession('user-uid-1')).rejects.toThrow(
        SessionNotFoundError,
      );
    });
  });

  describe('invalidateOnPasswordReset', () => {
    it('revokes refresh tokens and invalidates the active session', async () => {
      mockGetUserByEmail.mockResolvedValue({ uid: 'user-uid-1' });
      mockGetSession.mockResolvedValue(createSessionDoc());
      mockInvalidateSession.mockResolvedValue({
        invalidatedAt: '2026-08-26T10:10:00.000Z',
      });

      const result = await invalidateOnPasswordReset(
        'User@Everest.Engineering',
      );

      expect(result).toEqual({ invalidated: true });
      expect(mockGetUserByEmail).toHaveBeenCalledWith(
        'user@everest.engineering',
      );
      expect(mockRevokeRefreshTokens).toHaveBeenCalledWith('user-uid-1');
      expect(mockInvalidateSession).toHaveBeenCalledWith('user-uid-1');
    });

    it('stays silent when no account exists (no enumeration)', async () => {
      mockGetUserByEmail.mockRejectedValue(new Error('auth/user-not-found'));

      const result = await invalidateOnPasswordReset(
        'ghost@everest.engineering',
      );

      expect(result).toEqual({ invalidated: false });
      expect(mockRevokeRefreshTokens).not.toHaveBeenCalled();
      expect(mockGetSession).not.toHaveBeenCalled();
    });

    it('still revokes refresh tokens when the session is already invalidated', async () => {
      mockGetUserByEmail.mockResolvedValue({ uid: 'user-uid-1' });
      mockGetSession.mockResolvedValue(
        createSessionDoc({ invalidatedAt: '2026-08-26T09:00:00.000Z' }),
      );

      const result = await invalidateOnPasswordReset(
        'user@everest.engineering',
      );

      expect(result).toEqual({ invalidated: true });
      expect(mockRevokeRefreshTokens).toHaveBeenCalledWith('user-uid-1');
      expect(mockInvalidateSession).not.toHaveBeenCalled();
    });

    it('still invalidates the session when revocation fails (best-effort)', async () => {
      mockGetUserByEmail.mockResolvedValue({ uid: 'user-uid-1' });
      mockRevokeRefreshTokens.mockRejectedValue(new Error('network'));
      mockGetSession.mockResolvedValue(createSessionDoc());
      mockInvalidateSession.mockResolvedValue({
        invalidatedAt: '2026-08-26T10:10:00.000Z',
      });

      const result = await invalidateOnPasswordReset(
        'user@everest.engineering',
      );

      expect(result).toEqual({ invalidated: true });
      expect(mockInvalidateSession).toHaveBeenCalledWith('user-uid-1');
    });
  });

  describe('getSessionStatus', () => {
    it('returns none when no session exists', async () => {
      mockGetSession.mockResolvedValue(null);

      const result = await getSessionStatus('user-uid-1');

      expect(result.status).toBe('none');
    });

    it('returns active when session exists and is not invalidated', async () => {
      mockGetSession.mockResolvedValue(createSessionDoc());

      const result = await getSessionStatus('user-uid-1');

      expect(result.status).toBe('active');
      expect(result.sessionId).toBe('session-123');
    });

    it('returns invalidated when session exists and is invalidated', async () => {
      mockGetSession.mockResolvedValue(
        createSessionDoc({
          invalidatedAt: '2026-08-26T09:00:00.000Z',
        }),
      );

      const result = await getSessionStatus('user-uid-1');

      expect(result.status).toBe('invalidated');
      expect(result.invalidatedAt).toBe('2026-08-26T09:00:00.000Z');
    });
  });

  describe('getActiveSessionFcmToken', () => {
    it('returns the active session FCM token when session is active', async () => {
      mockGetSession.mockResolvedValue(
        createSessionDoc({ activeFcmToken: 'fcm-token-123' }),
      );

      const result = await getActiveSessionFcmToken('user-uid-1');

      expect(result).toBe('fcm-token-123');
    });

    it('returns null when session is invalidated', async () => {
      mockGetSession.mockResolvedValue(
        createSessionDoc({
          invalidatedAt: '2026-08-26T09:00:00.000Z',
          activeFcmToken: 'fcm-token-stale',
        }),
      );

      const result = await getActiveSessionFcmToken('user-uid-1');

      expect(result).toBeNull();
    });

    it('returns null when no session exists', async () => {
      mockGetSession.mockResolvedValue(null);

      const result = await getActiveSessionFcmToken('user-uid-1');

      expect(result).toBeNull();
    });

    it('returns null when session has no activeFcmToken', async () => {
      mockGetSession.mockResolvedValue(createSessionDoc());

      const result = await getActiveSessionFcmToken('user-uid-1');

      expect(result).toBeNull();
    });
  });
});
