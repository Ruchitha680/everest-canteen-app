import type { ValidationMessageKey } from '../types';

export interface EmailValidationResult {
  valid: boolean;
  errorKey?: ValidationMessageKey;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getConfiguredDomain(): string {
  return (process.env.EXPO_PUBLIC_EVEREST_EMAIL_DOMAIN ?? '').trim();
}

export function validateEverestEmail(rawEmail: string): EmailValidationResult {
  const email = rawEmail.trim();

  if (!email) {
    return { valid: false, errorKey: 'errorRequired' };
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { valid: false, errorKey: 'errorInvalidFormat' };
  }

  const allowedDomain = getConfiguredDomain().toLowerCase();
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();

  if (!allowedDomain || domain !== allowedDomain) {
    return { valid: false, errorKey: 'errorWrongDomain' };
  }

  return { valid: true };
}
