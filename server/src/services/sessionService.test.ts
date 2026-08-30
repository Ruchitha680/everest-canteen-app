import {
  checkSession,
  invalidateExistingSession,
  logoutSession,
  getSessionStatus,
  SessionNotFoundError,
} from './sessionService';

jest.mock('../models/sessionModel', () => ({
  getSession: jest.fn(),
  upsertSession: jest.fn(),
  invalidateSession: jest.fn(),
  deleteSession: jest.fn(),
}));

jest.mock('../config/firebase', () => {
  const runTransaction = jest.fn();
  const doc = jest.fn();
  return { getCanteenFirestore: () => ({ runTransaction, doc }) };
});

import { getCanteenFirestore } from '../config/firebase';

const mockRunTransaction = jest.mocked(
  getCanteenFirestore().runTransaction as jest.Mock,
);
const mockTxDoc = jest.mocked(getCanteenFirestore().doc as jest.Mock);

import {
  getSession,
  upsertSession,
  invalidateSession,
  deleteSession,
} from '../models/sessionModel';

const mockGetSession = jest.mocked(getSession);
const mockUpsertSession = jest.mocked(upsertSession);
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

  describe('checkSession (takeover)', () => {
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
  });

  describe('checkSession', () => {
    it('registers new session when no existing session', async () => {
      mockGetSession.mockResolvedValue(null);

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(result.status).toBe('registered');
      expect(result.sessionId).toBe('new-session');
      expect(mockUpsertSession).toHaveBeenCalled();
    });

    it('registers new session when existing session is invalidated', async () => {
      mockGetSession.mockResolvedValue(
        createSessionDoc({ invalidatedAt: '2026-08-26T09:00:00.000Z' }),
      );

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(result.status).toBe('registered');
      expect(mockUpsertSession).toHaveBeenCalled();
    });

    it('returns conflict when active session exists', async () => {
      mockGetSession.mockResolvedValue(createSessionDoc());

      const result = await checkSession({
        uid: 'user-uid-1',
        email: 'user@everest.engineering',
        sessionId: 'new-session',
      });

      expect(result.status).toBe('conflict');
      expect(result.existingSession).toBeDefined();
      expect(result.existingSession?.sessionId).toBe('session-123');
      expect(mockUpsertSession).not.toHaveBeenCalled();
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
    it('deletes the session and returns info', async () => {
      mockGetSession.mockResolvedValue(createSessionDoc());
      mockDeleteSession.mockResolvedValue(true);

      const result = await logoutSession('user-uid-1');

      expect(result.sessionId).toBe('session-123');
      expect(result.invalidatedAt).toBeDefined();
      expect(mockDeleteSession).toHaveBeenCalledWith('user-uid-1');
    });

    it('throws SessionNotFoundError when no session exists', async () => {
      mockGetSession.mockResolvedValue(null);

      await expect(logoutSession('user-uid-1')).rejects.toThrow(
        SessionNotFoundError,
      );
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
});
