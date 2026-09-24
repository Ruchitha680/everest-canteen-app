import {
  getSession,
  invalidateSession,
  deleteSession,
  updateHeartbeat,
  updateSessionFcmToken,
} from './sessionModel';

const mockGet = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();

jest.mock('../config/firebase', () => ({
  getCanteenFirestore: () => ({
    collection: () => ({
      doc: () => ({
        get: mockGet,
        update: mockUpdate,
        delete: mockDelete,
      }),
    }),
  }),
}));

function createSessionDoc(
  overrides: Partial<{
    sessionId: string;
    createdAt: string;
    lastActiveAt: string;
    invalidatedAt: string | null;
    deviceInfo: { userAgent?: string; platform?: 'web' | 'android' } | null;
    email: string;
  }> = {},
) {
  return {
    sessionId: 'session-123',
    createdAt: '2026-08-26T10:00:00.000Z',
    lastActiveAt: '2026-08-26T10:05:00.000Z',
    invalidatedAt: null,
    deviceInfo: { platform: 'web' as const },
    email: 'user@everest.engineering',
    ...overrides,
  };
}

describe('sessionModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getSession', () => {
    it('returns session document when it exists', async () => {
      const doc = createSessionDoc();
      mockGet.mockResolvedValue({
        exists: true,
        id: 'user-uid-1',
        data: () => doc,
      });

      const result = await getSession('user-uid-1');

      expect(result).toEqual({
        uid: 'user-uid-1',
        ...doc,
      });
    });

    it('returns null when session does not exist', async () => {
      mockGet.mockResolvedValue({ exists: false });

      const result = await getSession('user-uid-1');

      expect(result).toBeNull();
    });
  });

  describe('invalidateSession', () => {
    it('sets invalidatedAt timestamp on active session', async () => {
      const doc = createSessionDoc();
      mockGet.mockResolvedValue({
        exists: true,
        id: 'user-uid-1',
        data: () => doc,
      });

      const result = await invalidateSession('user-uid-1');

      expect(result).not.toBeNull();
      expect(result?.invalidatedAt).toBeDefined();
      expect(mockUpdate).toHaveBeenCalledWith({
        invalidatedAt: expect.any(String),
        lastActiveAt: expect.anything(),
      });
    });

    it('returns existing invalidatedAt if already invalidated', async () => {
      const doc = createSessionDoc({
        invalidatedAt: '2026-08-26T10:00:00.000Z',
      });
      mockGet.mockResolvedValue({
        exists: true,
        id: 'user-uid-1',
        data: () => doc,
      });

      const result = await invalidateSession('user-uid-1');

      expect(result?.invalidatedAt).toBe('2026-08-26T10:00:00.000Z');
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('returns null when session does not exist', async () => {
      mockGet.mockResolvedValue({ exists: false });

      const result = await invalidateSession('user-uid-1');

      expect(result).toBeNull();
    });
  });

  describe('deleteSession', () => {
    it('deletes existing session document', async () => {
      mockGet.mockResolvedValue({ exists: true });

      const result = await deleteSession('user-uid-1');

      expect(result).toBe(true);
      expect(mockDelete).toHaveBeenCalled();
    });

    it('returns false when session does not exist', async () => {
      mockGet.mockResolvedValue({ exists: false });

      const result = await deleteSession('user-uid-1');

      expect(result).toBe(false);
      expect(mockDelete).not.toHaveBeenCalled();
    });
  });

  describe('updateHeartbeat', () => {
    it('updates lastActiveAt on active session', async () => {
      const doc = createSessionDoc();
      mockGet.mockResolvedValue({
        exists: true,
        id: 'user-uid-1',
        data: () => doc,
      });

      const result = await updateHeartbeat('user-uid-1', 'session-123');

      expect(result).not.toBeNull();
      expect(result?.lastActiveAt).toBeDefined();
      expect(mockUpdate).toHaveBeenCalledWith({
        lastActiveAt: expect.any(String),
      });
    });

    it('updates lastActiveAt when the heartbeat matches the owning session', async () => {
      const doc = createSessionDoc({ sessionId: 'session-123' });
      mockGet.mockResolvedValue({
        exists: true,
        id: 'user-uid-1',
        data: () => doc,
      });

      const result = await updateHeartbeat('user-uid-1', 'session-123');

      expect(result).not.toBeNull();
      expect(mockUpdate).toHaveBeenCalledWith({
        lastActiveAt: expect.any(String),
      });
    });

    it('ignores a heartbeat that carries no sessionId when the document is owned', async () => {
      const doc = createSessionDoc({ sessionId: 'session-current' });
      mockGet.mockResolvedValue({
        exists: true,
        id: 'user-uid-1',
        data: () => doc,
      });

      const result = await updateHeartbeat('user-uid-1');

      expect(result).toBeNull();
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('ignores a heartbeat from a session that no longer owns the document', async () => {
      const doc = createSessionDoc({ sessionId: 'session-current' });
      mockGet.mockResolvedValue({
        exists: true,
        id: 'user-uid-1',
        data: () => doc,
      });

      const result = await updateHeartbeat('user-uid-1', 'session-superseded');

      expect(result).toBeNull();
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('returns null for invalidated session', async () => {
      const doc = createSessionDoc({
        invalidatedAt: '2026-08-26T10:00:00.000Z',
      });
      mockGet.mockResolvedValue({
        exists: true,
        id: 'user-uid-1',
        data: () => doc,
      });

      const result = await updateHeartbeat('user-uid-1');

      expect(result).toBeNull();
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('returns null when session does not exist', async () => {
      mockGet.mockResolvedValue({ exists: false });

      const result = await updateHeartbeat('user-uid-1');

      expect(result).toBeNull();
    });
  });

  describe('updateSessionFcmToken', () => {
    it('stores the token on the active session', async () => {
      mockGet.mockResolvedValue({
        exists: true,
        data: () => createSessionDoc(),
      });

      const result = await updateSessionFcmToken('user-uid-1', 'tok-1');

      expect(result).toBe(true);
      expect(mockUpdate).toHaveBeenCalledWith({ activeFcmToken: 'tok-1' });
    });

    it('returns false when the session does not exist', async () => {
      mockGet.mockResolvedValue({ exists: false });

      const result = await updateSessionFcmToken('user-uid-1', 'tok-1');

      expect(result).toBe(false);
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });
});
