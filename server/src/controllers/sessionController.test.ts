import type { Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  checkSessionHandler,
  heartbeatHandler,
  invalidateSessionHandler,
  logoutSessionHandler,
  sessionStatusHandler,
  updateSessionFcmTokenHandler,
} from './sessionController';
import * as sessionService from '../services/sessionService';
import { updateHeartbeat } from '../models/sessionModel';
import { ensureChefProfile } from '../services/userProfileService';
import { isChefIdentity } from '../middleware/requireChef';

jest.mock('../services/sessionService');
jest.mock('../models/sessionModel', () => ({
  updateHeartbeat: jest.fn(),
}));
jest.mock('../services/userProfileService', () => ({
  ensureChefProfile: jest.fn(),
}));
jest.mock('../middleware/requireChef', () => ({
  isChefIdentity: jest.fn(),
}));

const mockCheckSession = jest.mocked(sessionService.checkSession);
const mockInvalidateExistingSession = jest.mocked(
  sessionService.invalidateExistingSession,
);
const mockLogoutSession = jest.mocked(sessionService.logoutSession);
const mockGetSessionStatus = jest.mocked(sessionService.getSessionStatus);
const mockUpdateActiveFcmToken = jest.mocked(
  sessionService.updateActiveFcmToken,
);
const mockEnsureChefProfile = jest.mocked(ensureChefProfile);
const mockIsChefIdentity = jest.mocked(isChefIdentity);
const mockUpdateHeartbeat = jest.mocked(updateHeartbeat);

function createReq(
  overrides: Partial<AuthenticatedRequest> = {},
): AuthenticatedRequest {
  return {
    body: {},
    params: {},
    query: {},
    ...overrides,
  } as unknown as AuthenticatedRequest;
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
    beforeEach(() => {
      mockEnsureChefProfile.mockReset();
      mockIsChefIdentity.mockReset();
    });

    it('returns 401 when uid is missing', async () => {
      const req = createReq();
      const res = createRes();

      await checkSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(mockEnsureChefProfile).not.toHaveBeenCalled();
    });

    it('returns 400 when sessionId is missing', async () => {
      const req = createReq({
        body: {},
        uid: 'user-1',
        email: 'user@test.com',
      });
      const res = createRes();

      await checkSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('returns conflict status when session conflict detected', async () => {
      const req = createReq({
        body: { sessionId: 'new-session' },
        uid: 'user-1',
        email: 'user@test.com',
      });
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
        uid: 'user-1',
        email: 'user@test.com',
      });
      const res = createRes();

      mockIsChefIdentity.mockReturnValue(false);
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

    it('provisions the chef profile for chef identities before registering', async () => {
      const req = createReq({
        body: { sessionId: 'chef-session' },
        uid: 'chef-uid',
        email: 'ramesh@gmail.com',
      });
      const res = createRes();

      mockIsChefIdentity.mockReturnValue(true);
      mockCheckSession.mockResolvedValue({
        status: 'registered',
        sessionId: 'chef-session',
        createdAt: '2026-08-26T10:00:00.000Z',
      });

      await checkSessionHandler(req, res, next);

      expect(mockEnsureChefProfile).toHaveBeenCalledWith(
        'chef-uid',
        'ramesh@gmail.com',
      );
      expect(mockCheckSession).toHaveBeenCalledWith(
        expect.objectContaining({ uid: 'chef-uid' }),
      );
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'registered' }),
      );
    });

    it('does not provision a profile for non-chef identities', async () => {
      const req = createReq({
        body: { sessionId: 'user-session' },
        uid: 'user-1',
        email: 'user@test.com',
      });
      const res = createRes();

      mockIsChefIdentity.mockReturnValue(false);
      mockCheckSession.mockResolvedValue({
        status: 'registered',
        sessionId: 'user-session',
        createdAt: '2026-08-26T10:00:00.000Z',
      });

      await checkSessionHandler(req, res, next);

      expect(mockEnsureChefProfile).not.toHaveBeenCalled();
      expect(mockCheckSession).toHaveBeenCalled();
    });

    it('forwards service failures to the error handler', async () => {
      const req = createReq({
        body: { sessionId: 'session-1' },
        uid: 'user-1',
        email: 'user@test.com',
      });
      const res = createRes();
      const error = new Error('firestore down');
      mockCheckSession.mockRejectedValue(error);

      await checkSessionHandler(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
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
      const req = createReq({
        body: {},
        uid: 'user-1',
      });
      const res = createRes();

      await invalidateSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('invalidates session successfully', async () => {
      const req = createReq({
        body: { sessionId: 'session-123' },
        uid: 'user-1',
      });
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
        uid: 'user-1',
      });
      const res = createRes();

      mockInvalidateExistingSession.mockRejectedValue(
        new sessionService.SessionNotFoundError('Session not found'),
      );

      await invalidateSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('forwards unexpected failures to the error handler', async () => {
      const req = createReq({
        body: { sessionId: 'session-123' },
        uid: 'user-1',
      });
      const res = createRes();
      const error = new Error('firestore down');
      mockInvalidateExistingSession.mockRejectedValue(error);

      await invalidateSessionHandler(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('logoutSessionHandler', () => {
    it('returns 401 when uid is missing', async () => {
      const req = createReq();
      const res = createRes();

      await logoutSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('logs out successfully when the sessionId matches', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { sessionId: 'session-123' },
      });
      const res = createRes();

      mockLogoutSession.mockResolvedValue({
        sessionId: 'session-123',
        invalidatedAt: '2026-08-26T10:10:00.000Z',
      });

      await logoutSessionHandler(req, res, next);

      expect(mockLogoutSession).toHaveBeenCalledWith('user-1', 'session-123');
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'logged_out',
          sessionId: 'session-123',
        }),
      );
    });

    it('returns 400 when the session is owned by another login', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { sessionId: 'session-superseded' },
      });
      const res = createRes();
      mockLogoutSession.mockRejectedValue(
        new sessionService.SessionNotFoundError('No active session'),
      );

      await logoutSessionHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('forwards unexpected failures to the error handler', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { sessionId: 'session-123' },
      });
      const res = createRes();
      const error = new Error('firestore down');
      mockLogoutSession.mockRejectedValue(error);

      await logoutSessionHandler(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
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
      const req = createReq({ uid: 'user-1' });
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

    it('forwards service failures to the error handler', async () => {
      const req = createReq({ uid: 'user-1' });
      const res = createRes();
      const error = new Error('firestore down');
      mockGetSessionStatus.mockRejectedValue(error);

      await sessionStatusHandler(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('heartbeatHandler', () => {
    it('returns 401 when uid is missing', async () => {
      const req = createReq();
      const res = createRes();

      await heartbeatHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it('passes the sessionId from the body through to the model', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { sessionId: 'session-abc' },
      });
      const res = createRes();
      mockUpdateHeartbeat.mockResolvedValue({
        lastActiveAt: '2026-08-26T10:05:00.000Z',
      });

      await heartbeatHandler(req, res, next);

      expect(mockUpdateHeartbeat).toHaveBeenCalledWith('user-1', 'session-abc');
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'heartbeat' }),
      );
    });

    it('returns 400 when no active session matches the heartbeat', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { sessionId: 'session-superseded' },
      });
      const res = createRes();
      mockUpdateHeartbeat.mockResolvedValue(null);

      await heartbeatHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('forwards unexpected failures to the error handler', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { sessionId: 'session-123' },
      });
      const res = createRes();
      const error = new Error('firestore down');
      mockUpdateHeartbeat.mockRejectedValue(error);

      await heartbeatHandler(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('updateSessionFcmTokenHandler', () => {
    it('returns 401 when uid is missing', async () => {
      const req = createReq();
      const res = createRes();

      await updateSessionFcmTokenHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(mockUpdateActiveFcmToken).not.toHaveBeenCalled();
    });

    it('returns 400 when fcmToken is missing or blank', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { fcmToken: '   ' },
      });
      const res = createRes();

      await updateSessionFcmTokenHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(mockUpdateActiveFcmToken).not.toHaveBeenCalled();
    });

    it('updates the active session fcm token on success', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { fcmToken: 'tok-123' },
      });
      const res = createRes();
      mockUpdateActiveFcmToken.mockResolvedValue(true);

      await updateSessionFcmTokenHandler(req, res, next);

      expect(mockUpdateActiveFcmToken).toHaveBeenCalledWith(
        'user-1',
        'tok-123',
      );
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'updated', fcmToken: 'tok-123' }),
      );
    });

    it('returns 400 when no active session matches', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { fcmToken: 'tok-123' },
      });
      const res = createRes();
      mockUpdateActiveFcmToken.mockResolvedValue(false);

      await updateSessionFcmTokenHandler(req, res, next);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it('forwards unexpected failures to the error handler', async () => {
      const req = createReq({
        uid: 'user-1',
        body: { fcmToken: 'tok-123' },
      });
      const res = createRes();
      const error = new Error('firestore down');
      mockUpdateActiveFcmToken.mockRejectedValue(error);

      await updateSessionFcmTokenHandler(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
