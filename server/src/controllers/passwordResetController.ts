import type { NextFunction, Request, Response } from 'express';

import { invalidateOnPasswordReset } from '../services/sessionService';
import { failure, ok } from '../utils/responses';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Unauthenticated password-reset hook: invalidates the account's active
 * session (and revokes its refresh token) the moment a reset is requested,
 * so the old session can never outlive the reset. Unknown accounts still get
 * a 200 so the endpoint never leaks which emails are registered.
 */
export async function passwordResetInvalidateHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const body = (req.body ?? {}) as { email?: unknown };
  const email =
    typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

  if (!email || !EMAIL_PATTERN.test(email)) {
    failure(res, 400, 'VALIDATION', 'A valid email address is required');
    return;
  }

  try {
    const result = await invalidateOnPasswordReset(email);
    ok(res, result);
  } catch (err) {
    next(err);
  }
}
