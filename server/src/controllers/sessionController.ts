import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import {
  checkSession,
  invalidateExistingSession,
  logoutSession,
  getSessionStatus,
  updateActiveFcmToken,
  SessionNotFoundError,
} from '../services/sessionService';
import { ensureChefProfile } from '../services/userProfileService';
import { isChefIdentity } from '../middleware/requireChef';
import { updateHeartbeat } from '../models/sessionModel';
import { failure, ok } from '../utils/responses';

export async function checkSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { uid, email } = req as AuthenticatedRequest;
  const { sessionId, deviceInfo, takeover, fcmToken } = (req.body ?? {}) as {
    sessionId?: unknown;
    takeover?: unknown;
    deviceInfo?: {
      userAgent?: string;
      platform?: 'web' | 'android';
      deviceId?: string;
    };
    fcmToken?: unknown;
  };

  if (!uid || !email) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  if (typeof sessionId !== 'string' || !sessionId.trim()) {
    failure(res, 400, 'VALIDATION', 'sessionId is required');
    return;
  }

  try {
    // Chef sessions need a server-side profile (role:'chef') so a restored
    // session can re-derive the role on refresh/reopen and never bounce back
    // to Sign-In. Ensure it idempotently on every chef sign-in.
    if (isChefIdentity(req)) {
      await ensureChefProfile(uid, email);
    }

    const result = await checkSession({
      uid,
      email,
      sessionId: sessionId.trim(),
      takeover: takeover === true,
      deviceInfo,
      fcmToken: typeof fcmToken === 'string' ? fcmToken : undefined,
    });

    ok(res, result);
  } catch (err) {
    next(err);
  }
}

export async function invalidateSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { uid } = req as AuthenticatedRequest;
  const { sessionId } = (req.body ?? {}) as { sessionId?: unknown };

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  if (typeof sessionId !== 'string' || !sessionId.trim()) {
    failure(res, 400, 'VALIDATION', 'sessionId is required');
    return;
  }

  try {
    const result = await invalidateExistingSession(uid, sessionId.trim());
    ok(res, { status: 'invalidated', ...result });
  } catch (err) {
    if (err instanceof SessionNotFoundError) {
      failure(res, 400, 'SESSION_NOT_FOUND', err.message);
      return;
    }
    next(err);
  }
}

export async function logoutSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { uid } = req as AuthenticatedRequest;
  const { sessionId } = (req.body ?? {}) as { sessionId?: unknown };

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  try {
    const result = await logoutSession(
      uid,
      typeof sessionId === 'string' ? sessionId : undefined,
    );
    ok(res, { status: 'logged_out', ...result });
  } catch (err) {
    if (err instanceof SessionNotFoundError) {
      failure(res, 400, 'SESSION_NOT_FOUND', err.message);
      return;
    }
    next(err);
  }
}

export async function sessionStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  try {
    const result = await getSessionStatus(uid);
    ok(res, result);
  } catch (err) {
    next(err);
  }
}

export async function heartbeatHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { uid } = req as AuthenticatedRequest;
  const { sessionId } = (req.body ?? {}) as { sessionId?: unknown };

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  try {
    const result = await updateHeartbeat(
      uid,
      typeof sessionId === 'string' ? sessionId : undefined,
    );
    if (!result) {
      failure(res, 400, 'SESSION_NOT_FOUND', 'No active session');
      return;
    }
    ok(res, { status: 'heartbeat', ...result });
  } catch (err) {
    next(err);
  }
}

export async function updateSessionFcmTokenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { uid } = req as AuthenticatedRequest;
  const { fcmToken } = (req.body ?? {}) as { fcmToken?: unknown };

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  if (typeof fcmToken !== 'string' || !fcmToken.trim()) {
    failure(res, 400, 'VALIDATION', 'fcmToken is required');
    return;
  }

  try {
    const updated = await updateActiveFcmToken(uid, fcmToken.trim());
    if (!updated) {
      failure(res, 400, 'SESSION_NOT_FOUND', 'No active session');
      return;
    }
    ok(res, { status: 'updated', fcmToken: fcmToken.trim() });
  } catch (err) {
    next(err);
  }
}
