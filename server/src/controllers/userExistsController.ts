import type { NextFunction, Request, Response } from 'express';
import { loadEnv } from '../config/env';
import { userDocumentExists } from '../services/userDirectoryService';
import { failure, ok } from '../utils/responses';
import { EMAIL_PATTERN, isAcceptedEmail } from '../utils/validators';

export async function userExistsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawEmail = req.query.email;
    const email = typeof rawEmail === 'string' ? rawEmail.trim() : '';

    if (!email || !EMAIL_PATTERN.test(email)) {
      failure(res, 400, 'INVALID_EMAIL', 'A valid email address is required.');
      return;
    }

    if (
      !isAcceptedEmail(email, {
        everestEmailDomain: loadEnv().everestEmailDomain,
      })
    ) {
      failure(
        res,
        400,
        'INVALID_DOMAIN',
        'Only Everest Engineering emails are accepted.',
      );
      return;
    }

    // Profiles store lowercased emails (see userProfileService), so the
    // lookup value is normalized the same way.
    ok(res, { exists: await userDocumentExists(email.toLowerCase()) });
  } catch (error) {
    next(error);
  }
}
