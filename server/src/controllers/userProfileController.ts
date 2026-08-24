import type { NextFunction, Request, Response } from 'express';
import {
  InvalidSessionTokenError,
  ProfileValidationError,
  saveUserProfile,
} from '../services/userProfileService';
import { created, failure } from '../utils/responses';

export async function saveUserProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const idToken = typeof body.idToken === 'string' ? body.idToken : '';
    const fullName = typeof body.fullName === 'string' ? body.fullName : '';
    const phoneNumber =
      typeof body.phoneNumber === 'string' ? body.phoneNumber : '';

    if (!idToken) {
      failure(res, 401, 'VALIDATION', 'A session token is required.');
      return;
    }

    try {
      const profile = await saveUserProfile({ idToken, fullName, phoneNumber });
      created(res, { user: profile });
    } catch (error) {
      if (error instanceof ProfileValidationError) {
        failure(res, 400, 'VALIDATION', error.message);
        return;
      }
      if (error instanceof InvalidSessionTokenError) {
        failure(res, 401, 'VALIDATION', error.message);
        return;
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
}
