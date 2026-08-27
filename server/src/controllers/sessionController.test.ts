import type { Request, Response } from 'express';

import {
  checkSessionHandler,
  invalidateSessionHandler,
  logoutSessionHandler,
  sessionStatusHandler,
} from './sessionController';
import * as sessionService from '../services/sessionService';

jest.mock('../services/sessionService');

const mockCheckSession = jest.mocked(sessionService.checkSession);
const mockInvalidateExistingSession = jest.mocked(
  sessionService.invalidateExistingSession,
);
const mockLogoutSession = jest.mocked(sessionService.logoutSession);
const mockGetSessionStatus = jest.mocked(sessionService.getSessionStatus);

function createReq(overrides: Partial<Request> = {}) {
  return {
    body: {},
    params: {},
    query: {},
    ...overrides,
  } as unknown as Request;
}

function createRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  } as unknown as Response;
  return res;
}

const next = jest.fn();

describe('sessionController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('checkSessionHandler', () => {
    it('returns 401 when uid is missing', async () => {
      const req = createReq();
      const res = createRes();

      await checkSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('returns 400 when sessionId is missing', async () => {
      const req = createReq({
        body: {},
      });
      (req as any).uid = 'user-1';
      (req as any).email = 'user@test.com';
      const res = createRes();

      await checkSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('returns conflict status when session conflict detected', async () => {
      const req = createReq({
        body: { sessionId: 'new-session' },
      });
      (req as any).uid = 'user-1';
      (req as any).email = 'user@test.com';
      const res = createRes();

      mockCheckSession.mockResolvedValue({
        status: 'conflict',
        sessionId: 'new-session',
        createdAt: '2026-08-26T10:00:00.000Z',
        existingSession: {
          sessionId: 'old-session',
          createdAt: '2026-08-26T09:00:00.000Z',
          lastActiveAt: '2026-08-26T09:05:00.000Z',
        },
      });

      await checkSessionHandler(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'conflict' }),
      );
    });

    it('returns registered status when no conflict', async () => {
      const req = createReq({
        body: { sessionId: 'new-session' },
      });
      (req as any).uid = 'user-1';
      (req as any).email = 'user@test.com';
      const res = createRes();

      mockCheckSession.mockResolvedValue({
        status: 'registered',
        sessionId: 'new-session',
        createdAt: '2026-08-26T10:00:00.000Z',
      });

      await checkSessionHandler(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'registered' }),
      );
    });
  });

  describe('invalidateSessionHandler', () => {
    it('returns 401 when uid is missing', async () => {
      const req = createReq();
      const res = createRes();

      await invalidateSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('returns 400 when sessionId is missing', async () => {
      const req = createReq({ body: {} });
      (req as any).uid = 'user-1';
      const res = createRes();

      await invalidateSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('invalidates session successfully', async () => {
      const req = createReq({
        body: { sessionId: 'session-123' },
      });
      (req as any).uid = 'user-1';
      const res = createRes();

      mockInvalidateExistingSession.mockResolvedValue({
        invalidatedAt: '2026-08-26T10:10:00.000Z',
      });

      await invalidateSessionHandler(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'invalidated',
          invalidatedAt: '2026-08-26T10:10:00.000Z',
        }),
      );
    });

    it('returns 400 when session not found', async () => {
      const req = createReq({
        body: { sessionId: 'session-123' },
      });
      (req as any).uid = 'user-1';
      const res = createRes();

      mockInvalidateExistingSession.mockRejectedValue(
        new sessionService.SessionNotFoundError('Session not found'),
      );

      await invalidateSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  describe('logoutSessionHandler', () => {
    it('returns 401 when uid is missing', async () => {
      const req = createReq();
      const res = createRes();

      await logoutSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('logs out successfully', async () => {
      const req = createReq();
      (req as any).uid = 'user-1';
      const res = createRes();

      mockLogoutSession.mockResolvedValue({
        sessionId: 'session-123',
        invalidatedAt: '2026-08-26T10:10:00.000Z',
      });

      await logoutSessionHandler(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'logged_out',
          sessionId: 'session-123',
        }),
      );
    });
  });

  describe('sessionStatusHandler', () => {
    it('returns 401 when uid is missing', async () => {
      const req = createReq();
      const res = createRes();

      await sessionStatusHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('returns session status', async () => {
      const req = createReq();
      (req as any).uid = 'user-1';
      const res = createRes();

      mockGetSessionStatus.mockResolvedValue({
        status: 'active',
        sessionId: 'session-123',
        createdAt: '2026-08-26T10:00:00.000Z',
        lastActiveAt: '2026-08-26T10:05:00.000Z',
      });

      await sessionStatusHandler(req, res, next);

      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'active' }),
      );
    });
  });
});
