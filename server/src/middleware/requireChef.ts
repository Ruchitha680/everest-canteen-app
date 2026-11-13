import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import { getChefEmail } from '../config/env';
import { failure } from '../utils/responses';
import { timingSafeEquals } from '../utils/timingSafeEquals';

export function isChefIdentity(req: Request): boolean {
  const { uid, email } = req as AuthenticatedRequest;
  if (!uid || !email) {
    return false;
  }
  let configured: string;
  try {
    configured = getChefEmail();
  } catch {
    return false;
  }
  return timingSafeEquals(configured, email.trim().toLowerCase());
}

export function requireChef(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
    return;
  }

  if (!isChefIdentity(req)) {
    failure(res, 403, 'FORBIDDEN', 'Chef access required');
    return;
  }

  next();
}
