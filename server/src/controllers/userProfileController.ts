import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedRequest } from '../types/http';
import {
  DuplicateProfileEmailError,
  getProfileByEmail,
  OngoingOrdersError,
  ProfileNotFoundError,
  ProfileValidationError,
  saveUserProfile,
  updateProfileFields,
  deleteUserProfile,
} from '../services/userProfileService';
import { created, failure, ok } from '../utils/responses';

/**
 * Reads the caller's OWN profile. Identity comes exclusively from the
 * verified ID token (`requireAuth`); the `?email=` query parameter is
 * ignored so no caller can look up another member's account.
 */
export async function getUserProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email } = req as AuthenticatedRequest;
    if (!email) {
      failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
      return;
    }
    ok(res, { user: await getProfileByEmail(email) });
  } catch (error) {
    next(error);
  }
}

/**
 * Applies profile edits to the CALLER's account only. The uid comes from the
 * verified ID token (`requireAuth`); any uid in the request body is ignored
 * so no caller can modify another member's profile.
 */
export async function patchUserProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { uid } = req as AuthenticatedRequest;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName = typeof body.fullName === 'string' ? body.fullName : '';
    const phoneNumber =
      typeof body.phoneNumber === 'string' ? body.phoneNumber : '';

    if (!uid) {
      failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
      return;
    }

    try {
      const profile = await updateProfileFields({
        uid,
        fullName,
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

/**
 * Creates the member profile tied to the caller's verified Firebase account
 * (`requireAuth`), never to an arbitrary body uid.
 */
export async function saveUserProfileHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { uid, email } = req as AuthenticatedRequest;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const fullName = typeof body.fullName === 'string' ? body.fullName : '';
    const phoneNumber =
      typeof body.phoneNumber === 'string' ? body.phoneNumber : '';

    if (!uid || !email) {
      failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
      return;
    }

    try {
      const profile = await saveUserProfile({
        uid,
        email,
        fullName,
        phoneNumber,
      });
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
    const { uid } = req as AuthenticatedRequest;
    if (!uid) {
      failure(res, 401, 'UNAUTHORIZED', 'Authentication required');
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
