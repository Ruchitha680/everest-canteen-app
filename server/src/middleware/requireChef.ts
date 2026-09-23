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
 * Chef-role predicate shared by the chef gate and the ticket controllers:
 * admits the request only when a verified ID-token email matches the
 * configured chef email. Fails closed on any missing identity/config.
 */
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
  return emailsMatch(configured, email.trim().toLowerCase());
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
