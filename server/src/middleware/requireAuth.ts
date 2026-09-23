import type { NextFunction, Request, Response } from 'express';
import { getAuth } from 'firebase-admin/auth';

import { ensureFirebaseAdminApp } from '../config/firebase';
import type { AuthenticatedRequest } from '../types/http';
import { failure } from '../utils/responses';

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  getAuth(ensureFirebaseAdminApp())
    // checkRevoked: verify the ID token was issued AFTER the latest
    // revokeRefreshTokens(uid) call (e.g. a password reset), so revocations
    // take effect immediately instead of lingering until token expiry.
    .verifyIdToken(token, true)
    .then((decoded) => {
      (req as AuthenticatedRequest).uid = decoded.uid;
      (req as AuthenticatedRequest).email =
        typeof decoded.email === 'string' ? decoded.email : '';
      next();
    })
    .catch(() => {
      failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    });
}
