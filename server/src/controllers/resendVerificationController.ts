import type { NextFunction, Request, Response } from 'express';
import { loadEnv } from '../config/env';
import { requestResendVerification } from '../services/resendVerificationService';
import { failure, ok } from '../utils/responses';
import { EMAIL_PATTERN, isAcceptedEmail } from '../utils/validators';

export async function resendVerificationHandler(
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

    const outcome = await requestResendVerification(email);

    switch (outcome.kind) {
      case 'rotated':
        ok(res, { tempPassword: outcome.tempPassword });
        return;
      case 'userNotFound':
        failure(
          res,
          404,
          'USER_NOT_FOUND',
          'No account exists for this email.',
        );
        return;
      case 'alreadyRegistered':
        failure(
          res,
          403,
          'ALREADY_REGISTERED',
          'This account has already completed registration. Use the Forgot Password option to reset your password.',
        );
        return;
    }
  } catch (error) {
    next(error);
  }
}
