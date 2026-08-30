import type { NextFunction, Request, Response } from 'express';
import {
  DuplicateProfileEmailError,
  getProfileByEmail,
  InvalidSessionTokenError,
  OngoingOrdersError,
  ProfileNotFoundError,
  ProfileValidationError,
  saveUserProfile,
  updateProfileFields,
  deleteUserProfile,
} from '../services/userProfileService';
import { created, failure, ok } from '../utils/responses';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function getUserProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawEmail = req.query.email;
    const email = typeof rawEmail === 'string' ? rawEmail.trim() : '';

    if (!email || !EMAIL_PATTERN.test(email)) {
      failure(res, 400, 'VALIDATION', 'A valid email address is required.');
      return;
    }

    // No domain restriction here: the chef identity may use a personal
    // address (e.g. ramesh@gmail.com), and this read only exposes fields
    // that account already shows about itself.
    ok(res, { user: await getProfileByEmail(email) });
  } catch (error) {
    next(error);
  }
}

export async function patchUserProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const uid = typeof body.uid === 'string' ? body.uid : '';
    const fullName = typeof body.fullName === 'string' ? body.fullName : '';
    const email = typeof body.email === 'string' ? body.email : '';
    const phoneNumber =
      typeof body.phoneNumber === 'string' ? body.phoneNumber : '';

    if (!uid.trim()) {
      failure(res, 400, 'VALIDATION', 'An account id is required.');
      return;
    }

    try {
      const profile = await updateProfileFields({
        uid,
        fullName,
        email,
        phoneNumber,
      });
      ok(res, { user: profile });
    } catch (error) {
      if (
        error instanceof ProfileValidationError ||
        error instanceof ProfileNotFoundError
      ) {
        failure(
          res,
          error instanceof ProfileNotFoundError ? 404 : 400,
          'VALIDATION',
          error.message,
        );
        return;
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
}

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
      if (error instanceof DuplicateProfileEmailError) {
        failure(
          res,
          409,
          'EMAIL_ALREADY_REGISTERED',
          'This email is already registered. You already have an account — try signing in instead.',
        );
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

export async function deleteUserProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const uid = (req as { uid?: string }).uid;
    if (!uid) {
      failure(res, 401, 'UNAUTHORIZED', 'Sign in to continue');
      return;
    }

    try {
      await deleteUserProfile(uid);
      ok(res, { deleted: true });
    } catch (error) {
      if (error instanceof OngoingOrdersError) {
        failure(res, 409, 'ONGOING_ORDERS', error.message);
        return;
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
}
