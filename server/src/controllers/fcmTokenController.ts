import type { NextFunction, Request, Response } from 'express';

import type { AuthenticatedRequest } from '../types/http';
import { registerToken, removeToken } from '../services/fcmTokenService';
import { failure, ok } from '../utils/responses';

export async function registerFCMTokenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { uid, email } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    return;
  }

  const body = req.body as { token?: unknown };
  const token = typeof body.token === 'string' ? body.token.trim() : '';

  if (!token) {
    failure(res, 400, 'INVALID_TOKEN', 'Token is required');
    return;
  }

  try {
    await registerToken(uid, email ?? '', token);
    ok(res, { message: 'Token registered successfully' });
  } catch (err) {
    next(err);
  }
}

export async function removeFCMTokenHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const { uid } = req as AuthenticatedRequest;

  if (!uid) {
    failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
    return;
  }

  const body = req.body as { token?: unknown };
  const token = typeof body.token === 'string' ? body.token.trim() : '';

  if (!token) {
    failure(res, 400, 'INVALID_TOKEN', 'Token is required');
    return;
  }

  try {
    await removeToken(uid, token);
    ok(res, { message: 'Token removed successfully' });
  } catch (err) {
    next(err);
  }
}
