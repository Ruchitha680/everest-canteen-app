import {
  checkSession,
  invalidateSession,
  logoutSession,
  getSessionStatus,
} from './sessionService';

const mockGetIdToken = jest.fn();
const mockCurrentUser = { getIdToken: mockGetIdToken };

jest.mock('../../../services/firebase/firebase', () => ({
  getFirebaseAuth: () => ({
    currentUser: mockCurrentUser,
  }),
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
      if (result.ok) {
        expect(result.status).toBe('conflict');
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
        json: () =>
          Promise.resolve({ error: { code: 'SESSION_NOT_FOUND' } }),
      });

      const result = await invalidateSession({ sessionId: 'session-123' });

      expect(result.ok).toBe(false);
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

      const result = await logoutSession();

      expect(result.ok).toBe(true);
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
});
