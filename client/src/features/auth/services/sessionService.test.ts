import {
  checkSession,
  invalidateSession,
  logoutSession,
  getSessionStatus,
  sendHeartbeat,
  sendLogoutBeacon,
  updateSessionFcmToken,
} from './sessionService';

const mockGetIdToken = jest.fn();
const mockCurrentUser = { getIdToken: mockGetIdToken };
const mockGetFirebaseAuth = jest.fn();

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
}));

jest.mock('../../../services/registrationApi', () => ({
  apiBaseUrl: () => 'http://localhost:3000',
}));

const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('sessionService (client)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetIdToken.mockResolvedValue('mock-token');
    mockGetFirebaseAuth.mockReturnValue({ currentUser: mockCurrentUser });
  });

  describe('checkSession', () => {
    it('returns error when not authenticated', async () => {
      mockGetIdToken.mockResolvedValue(null);

      const result = await checkSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe('invalidCredentials');
      }
    });

    it('returns error when there is no signed-in user', async () => {
      mockGetFirebaseAuth.mockReturnValue({ currentUser: null });

      const result = await checkSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(false);
    });

    it('returns error when the identity token cannot be minted', async () => {
      mockGetIdToken.mockRejectedValue(new Error('token mint failed'));

      const result = await checkSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(false);
    });

    it('registers new session when no conflict', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({ status: 'registered', sessionId: 'session-123' }),
      });

      const result = await checkSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.status).toBe('registered');
        expect(result.sessionId).toBe('session-123');
      }
    });

    it('returns conflict when active session exists', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            status: 'conflict',
            sessionId: 'new-session',
            existingSession: {
              sessionId: 'old-session',
              createdAt: '2026-08-26T10:00:00.000Z',
              lastActiveAt: '2026-08-26T10:05:00.000Z',
            },
          }),
      });

      const result = await checkSession({ sessionId: 'new-session' });

      expect(result.ok).toBe(true);
      if (result.ok && result.status === 'conflict') {
        expect(result.existingSession).toBeDefined();
        expect(result.existingSession?.sessionId).toBe('old-session');
      }
    });

    it('returns error on network failure', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await checkSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(false);
    });

    it('sends deviceInfo when provided', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({ status: 'registered', sessionId: 'session-123' }),
      });

      await checkSession({
        sessionId: 'session-123',
        deviceInfo: { platform: 'web', userAgent: 'Mozilla/5.0' },
      });

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/v1/sessions/check',
        expect.objectContaining({
          body: expect.stringContaining('"platform":"web"'),
        }),
      );
    });
  });

  describe('invalidateSession', () => {
    it('returns error when not authenticated', async () => {
      mockGetIdToken.mockResolvedValue(null);

      const result = await invalidateSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(false);
    });

    it('invalidates session successfully', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: 'invalidated' }),
      });

      const result = await invalidateSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.sessionId).toBe('session-123');
      }
    });

    it('returns error on failure', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: { code: 'SESSION_NOT_FOUND' } }),
      });

      const result = await invalidateSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(false);
    });

    it('returns error when the failure body is unreadable', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.reject(new Error('bad body')),
      });

      const result = await invalidateSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe('unexpectedError');
      }
    });

    it('returns a network error when the request throws', async () => {
      mockFetch.mockRejectedValue(new Error('offline'));

      const result = await invalidateSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe('networkError');
      }
    });
  });

  describe('logoutSession', () => {
    it('returns error when not authenticated', async () => {
      mockGetIdToken.mockResolvedValue(null);

      const result = await logoutSession();

      expect(result.ok).toBe(false);
    });

    it('logs out successfully', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({ status: 'logged_out', sessionId: 'session-123' }),
      });

      const result = await logoutSession('session-123');

      expect(result.ok).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/v1/sessions/logout',
        expect.objectContaining({
          body: expect.stringContaining('"sessionId":"session-123"'),
        }),
      );
    });
  });

  describe('sendHeartbeat', () => {
    it('returns not ok when not authenticated', async () => {
      mockGetIdToken.mockResolvedValue(null);

      const result = await sendHeartbeat('session-123');

      expect(result.ok).toBe(false);
    });

    it('sends the owning sessionId in the body', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      await sendHeartbeat('session-123');

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/v1/sessions/heartbeat',
        expect.objectContaining({
          body: expect.stringContaining('"sessionId":"session-123"'),
        }),
      );
    });
  });

  describe('sendLogoutBeacon', () => {
    it('stays silent without a signed-in user', () => {
      mockGetFirebaseAuth.mockReturnValueOnce({ currentUser: null });

      sendLogoutBeacon('session-123');

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('sends a keepalive logout with the owning sessionId', async () => {
      mockGetIdToken.mockResolvedValue('mock-token');
      mockFetch.mockResolvedValue({ ok: true });

      sendLogoutBeacon('session-123');
      await Promise.resolve();
      await Promise.resolve();

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/v1/sessions/logout',
        expect.objectContaining({
          keepalive: true,
          body: expect.stringContaining('"sessionId":"session-123"'),
        }),
      );
    });
  });

  describe('getSessionStatus', () => {
    it('returns error when not authenticated', async () => {
      mockGetIdToken.mockResolvedValue(null);

      const result = await getSessionStatus();

      expect(result.ok).toBe(false);
    });

    it('returns active status', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({ status: 'active', sessionId: 'session-123' }),
      });

      const result = await getSessionStatus();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.status).toBe('active');
      }
    });

    it('defaults an absent status to none', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ sessionId: 'session-123' }),
      });

      const result = await getSessionStatus();

      expect(result).toEqual({
        ok: true,
        status: 'none',
        sessionId: 'session-123',
      });
    });

    it('returns invalidated status', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: 'invalidated' }),
      });

      const result = await getSessionStatus();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.status).toBe('invalidated');
      }
    });

    it('returns none status', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ status: 'none' }),
      });

      const result = await getSessionStatus();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.status).toBe('none');
      }
    });
  });

  describe('error mapping', () => {
    it('maps an UNAUTHORIZED response to invalidCredentials', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: { code: 'UNAUTHORIZED' } }),
      });

      await expect(checkSession({ sessionId: 'session-123' })).resolves.toEqual(
        { ok: false, error: 'invalidCredentials' },
      );
    });

    it('maps a SESSION_INVALIDATED response to unexpectedError', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: { code: 'SESSION_INVALIDATED' } }),
      });

      await expect(checkSession({ sessionId: 'session-123' })).resolves.toEqual(
        { ok: false, error: 'unexpectedError' },
      );
    });

    it('maps a NETWORK_ERROR response to networkError', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: { code: 'NETWORK_ERROR' } }),
      });

      await expect(logoutSession('session-123')).resolves.toEqual({
        ok: false,
        error: 'networkError',
      });
    });

    it('falls back to unexpectedError when the error body is unreadable', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.reject(new Error('not json')),
      });

      await expect(checkSession({ sessionId: 'session-123' })).resolves.toEqual(
        { ok: false, error: 'unexpectedError' },
      );
    });

    it('treats a missing error code as unexpectedError', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: {} }),
      });

      await expect(
        invalidateSession({ sessionId: 'session-123' }),
      ).resolves.toEqual({ ok: false, error: 'unexpectedError' });
    });

    it('falls back to unexpectedError on logout when the body is unreadable', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.reject(new Error('bad body')),
      });

      await expect(logoutSession('session-123')).resolves.toEqual({
        ok: false,
        error: 'unexpectedError',
      });
    });
  });

  describe('network failure handling', () => {
    it('reports a network failure from logoutSession', async () => {
      mockFetch.mockRejectedValue(new Error('offline'));

      const result = await logoutSession('session-123');

      expect(result).toEqual({ ok: false, error: 'networkError' });
    });

    it('reports a network failure from getSessionStatus', async () => {
      mockFetch.mockRejectedValue(new Error('offline'));

      const result = await getSessionStatus();

      expect(result).toEqual({ ok: false, error: 'networkError' });
    });

    it('maps a SESSION_NOT_FOUND from getSessionStatus to unexpectedError', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: { code: 'SESSION_NOT_FOUND' } }),
      });

      const result = await getSessionStatus();

      expect(result).toEqual({ ok: false, error: 'unexpectedError' });
    });

    it('falls back to unexpectedError from getSessionStatus on an unreadable body', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        json: () => Promise.reject(new Error('bad body')),
      });

      const result = await getSessionStatus();

      expect(result).toEqual({ ok: false, error: 'unexpectedError' });
    });

    it('reports a network failure from sendHeartbeat', async () => {
      mockFetch.mockRejectedValue(new Error('offline'));

      const result = await sendHeartbeat('session-123');

      expect(result).toEqual({ ok: false });
    });

    it('reports a server-side heartbeat rejection', async () => {
      mockFetch.mockResolvedValue({ ok: false });

      const result = await sendHeartbeat('session-123');

      expect(result).toEqual({ ok: false });
    });

    it('swallows a logout beacon whose identity token could not be minted', async () => {
      mockGetIdToken.mockRejectedValue(new Error('token mint failed'));

      sendLogoutBeacon('session-123');
      await Promise.resolve();
      await Promise.resolve();

      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('updateSessionFcmToken', () => {
    it('returns not ok when the token cannot be minted', async () => {
      mockGetIdToken.mockResolvedValue(null);

      const result = await updateSessionFcmToken('fcm-1');

      expect(result).toEqual({ ok: false });
    });

    it('registers the FCM token on the current session', async () => {
      mockFetch.mockResolvedValue({ ok: true });

      const result = await updateSessionFcmToken('fcm-1');

      expect(result).toEqual({ ok: true });
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:3000/api/v1/sessions/fcm-token',
        expect.objectContaining({
          body: expect.stringContaining('"fcmToken":"fcm-1"'),
        }),
      );
    });

    it('surfaces a rejected registration as not ok', async () => {
      mockFetch.mockRejectedValue(new Error('offline'));

      const result = await updateSessionFcmToken('fcm-1');

      expect(result).toEqual({ ok: false });
    });
  });
});
