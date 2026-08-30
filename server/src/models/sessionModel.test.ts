import {
  getSession,
  upsertSession,
  invalidateSession,
  deleteSession,
  updateHeartbeat,
} from './sessionModel';

const mockSet = jest.fn();
const mockGet = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();

jest.mock('../config/firebase', () => ({
  getCanteenFirestore: () => ({
    collection: () => ({
      doc: () => ({
        get: mockGet,
        set: mockSet,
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

  describe('upsertSession', () => {
    it('creates a new session document', async () => {
      mockGet.mockResolvedValue({ exists: false });

      const session = createSessionDoc();
      const result = await upsertSession('user-uid-1', session);

      expect(mockSet).toHaveBeenCalledWith({
        sessionId: session.sessionId,
        createdAt: session.createdAt,
        lastActiveAt: session.lastActiveAt,
        invalidatedAt: session.invalidatedAt,
        deviceInfo: session.deviceInfo,
        email: session.email,
      });
      expect(result).toEqual({ uid: 'user-uid-1', ...session });
    });

    it('replaces existing session document', async () => {
      const existingDoc = createSessionDoc({
        sessionId: 'old-session',
        invalidatedAt: null,
      });
      mockGet.mockResolvedValue({
        exists: true,
        id: 'user-uid-1',
        data: () => existingDoc,
      });

      const newSession = createSessionDoc({ sessionId: 'new-session' });
      const result = await upsertSession('user-uid-1', newSession);

      expect(mockSet).toHaveBeenCalled();
      expect(result.sessionId).toBe('new-session');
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

      const result = await updateHeartbeat('user-uid-1');

      expect(result).not.toBeNull();
      expect(result?.lastActiveAt).toBeDefined();
      expect(mockUpdate).toHaveBeenCalledWith({
        lastActiveAt: expect.any(String),
      });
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
});
