import type { NextFunction, Request, Response } from 'express';
import { getChefEmail, loadEnv } from '../config/env';
import {
  createSignInCustomToken,
  setPasswordForUser,
  signInWithPasswordServerSide,
} from '../services/firebaseAuthService';
import {
  decryptPassword,
  PasswordCipherError,
} from '../services/passwordCipherService';
import type { AuthenticatedRequest } from '../types/http';
import { failure, ok } from '../utils/responses';
import { EMAIL_PATTERN, isAcceptedEmail } from '../utils/validators';
import { logger } from '../utils/logger';

function isChefEmail(email: string): boolean {
  try {
    return email.trim().toLowerCase() === getChefEmail();
  } catch {
    return false;
  }
}

export async function loginHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawEmail = req.body?.email;
    const email = typeof rawEmail === 'string' ? rawEmail.trim() : '';
    const rawPassword = req.body?.password;

    if (!email || !EMAIL_PATTERN.test(email)) {
      failure(res, 400, 'INVALID_EMAIL', 'A valid email address is required.');
      return;
    }

    if (
      !isChefEmail(email) &&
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

    if (typeof rawPassword !== 'string' || rawPassword.trim().length === 0) {
      failure(
        res,
        400,
        'INVALID_ENCRYPTED_PASSWORD',
        'An encrypted password is required.',
      );
      return;
    }

    let password: string;
    try {
      password = decryptPassword(rawPassword.trim());
    } catch (error) {
      if (
        error instanceof PasswordCipherError &&
        error.code === 'MISSING_PREFIX'
      ) {
        failure(
          res,
          400,
          'INVALID_ENCRYPTED_PASSWORD',
          'Passwords must be sent as ciphertext.',
        );
        return;
      }
      logger.error('[auth][login] password decrypt failed:', error);
      failure(res, 401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
      return;
    }

    const outcome = await signInWithPasswordServerSide(email, password);
    switch (outcome.kind) {
      case 'ok':
        if (outcome.email.trim().toLowerCase() !== email.toLowerCase()) {
          failure(
            res,
            401,
            'INVALID_CREDENTIALS',
            'Incorrect email or password.',
          );
          return;
        }
        try {
          const token = await createSignInCustomToken(outcome.uid);
          ok(res, { token });
        } catch (error) {
          logger.error('[auth][login] custom token mint failed:', error);
          failure(res, 500, 'INTERNAL', 'Sign-in could not be completed.');
        }
        return;
      case 'invalidCredentials':
        failure(
          res,
          401,
          'INVALID_CREDENTIALS',
          'Incorrect email or password.',
        );
        return;
      case 'userDisabled':
        failure(
          res,
          403,
          'ACCOUNT_DISABLED',
          'This account has been disabled.',
        );
        return;
      case 'rateLimited':
        failure(
          res,
          429,
          'RATE_LIMITED',
          'Too many attempts. Please try again later.',
        );
        return;
    }
  } catch (error) {
    next(error);
  }
}

export async function setPasswordHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawPassword = req.body?.password;
    if (typeof rawPassword !== 'string' || rawPassword.trim().length === 0) {
      failure(res, 400, 'VALIDATION', 'An encrypted password is required.');
      return;
    }

    let password: string;
    try {
      password = decryptPassword(rawPassword.trim());
    } catch (error) {
      logger.error('[auth][set-password] password decrypt failed:', error);
      failure(
        res,
        400,
        'INVALID_ENCRYPTED_PASSWORD',
        'Password payload could not be decrypted.',
      );
      return;
    }

    try {
      const uid = (req as AuthenticatedRequest).uid ?? '';
      await setPasswordForUser(uid, password);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/weak|at least 8|must contain/i.test(message)) {
        failure(
          res,
          400,
          'WEAK_PASSWORD',
          'Password must be at least 8 characters, include 1 uppercase letter and 1 special character.',
        );
        return;
      }
      next(error);
      return;
    }

    ok(res, { ok: true });
  } catch (error) {
    next(error);
  }
}
