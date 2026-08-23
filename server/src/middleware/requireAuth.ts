import type { NextFunction, Request, Response } from 'express';
import { getAuth } from 'firebase-admin/auth';

import { ensureFirebaseAdminApp } from '../config/firebase';
import type { AuthenticatedRequest } from '../types/http';
import { failure } from '../utils/responses';

/**
 * Guards routes that must know who is calling. Expects `Authorization: Bearer
 * <Firebase ID token>`; on success the decoded uid rides along as req.uid. Every
 * failure — missing header, wrong scheme, empty token, expired/invalid token —
 * short-circuits with the same 401 envelope so nothing about the failure mode
 * leaks to callers.
 */
export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    return;
  }

  ensureFirebaseAdminApp();
  getAuth()
    .verifyIdToken(token)
    .then((decoded) => {
      (req as AuthenticatedRequest).uid = decoded.uid;
      next();
    })
    .catch(() => {
      failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    });
}
