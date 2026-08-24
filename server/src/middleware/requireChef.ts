import { timingSafeEqual } from 'node:crypto';

import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import { getChefEmail } from '../config/env';
import { failure } from '../utils/responses';

function emailsMatch(configured: string, provided: string): boolean {
  const expectedBytes = Buffer.from(configured, 'utf8');
  const providedBytes = Buffer.from(provided, 'utf8');
  if (expectedBytes.length !== providedBytes.length) {
    return false;
  }
  return timingSafeEqual(expectedBytes, providedBytes);
}

/**
 * Chef-only gate (spec 009 FR-007): runs after requireAuth and admits the
 * request only when the verified ID-token email equals the configured chef
 * email. Any misconfiguration fails closed as FORBIDDEN.
 */
export function requireChef(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { uid, email } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    return;
  }

  let configured: string;
  try {
    configured = getChefEmail();
  } catch {
    failure(res, 403, 'FORBIDDEN', 'Chef access required');
    return;
  }

  if (!email || !emailsMatch(configured, email.trim().toLowerCase())) {
    failure(res, 403, 'FORBIDDEN', 'Chef access required');
    return;
  }

  next();
}
