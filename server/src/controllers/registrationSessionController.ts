import type { NextFunction, Request, Response } from 'express';
import { loadEnv } from '../config/env';
import { requestRegistrationSessionToken } from '../services/registrationSessionService';
import { failure, ok } from '../utils/responses';
import { EMAIL_PATTERN, isAcceptedEmail } from '../utils/validators';

export async function registrationSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawEmail = req.body?.email;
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

    const outcome = await requestRegistrationSessionToken(email);

    switch (outcome.kind) {
      case 'created':
        ok(res, { token: outcome.token });
        return;
      case 'userNotFound':
        failure(
          res,
          404,
          'USER_NOT_FOUND',
          'No account exists for this email.',
        );
        return;
      case 'emailNotVerified':
        failure(
          res,
          409,
          'EMAIL_NOT_VERIFIED',
          'This email is not verified yet.',
        );
        return;
      case 'alreadyCompleted':
        failure(
          res,
          409,
          'ALREADY_COMPLETED',
          'This account has already completed registration.',
        );
        return;
    }
  } catch (error) {
    next(error);
  }
}
