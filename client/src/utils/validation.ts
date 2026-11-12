import type { EmailFormatErrorKey } from '../types';
import { COUNTRY_CODE_PREFIX } from '../constants/phone';
import strings from '../constants/strings.json';

export interface EmailValidationResult {
  valid: boolean;
  errorKey?: EmailFormatErrorKey;
}

interface ValidateEverestEmailOptions {
  requireLowercaseDomain?: boolean;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;
const PERSON_NAME_PATTERN = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
export const NAME_MAX_LENGTH = 20;

function getConfiguredDomain(): string {
  return (process.env.EXPO_PUBLIC_USER_DOMAIN ?? '').trim();
}

export function validateEverestEmail(
  rawEmail: string,
  options: ValidateEverestEmailOptions = {},
): EmailValidationResult {
  const email = rawEmail.trim();

  if (!email) {
    return { valid: false, errorKey: 'errorRequired' };
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { valid: false, errorKey: 'errorInvalidFormat' };
  }

  const allowedDomain = getConfiguredDomain().toLowerCase();
  const rawDomain = email.slice(email.lastIndexOf('@') + 1);
  const domain = rawDomain.toLowerCase();

  if (!allowedDomain || domain !== allowedDomain) {
    return { valid: false, errorKey: 'errorWrongDomain' };
  }

  if (options.requireLowercaseDomain && rawDomain !== domain) {
    return { valid: false, errorKey: 'errorDomainCase' };
  }

  return { valid: true };
}

export function validateChefOrEverestEmail(
  rawEmail: string,
): EmailValidationResult {
  const email = rawEmail.trim();

  if (!email) {
    return { valid: false, errorKey: 'errorRequired' };
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { valid: false, errorKey: 'errorInvalidFormat' };
  }

  const normalizedEmail = email.toLowerCase();
  const chefAddr = (process.env.EXPO_PUBLIC_CHEF_EMAIL ?? '')
    .trim()
    .toLowerCase();

  if (chefAddr && normalizedEmail === chefAddr) {
    return { valid: true };
  }

  return validateEverestEmail(email);
}

export function validateIndianMobile(rawNumber: string): string | null {
  const value = rawNumber.trim();
  if (value.length === 0) {
    return strings.profile.editValidation.phoneRequired;
  }
  if (!INDIAN_MOBILE_PATTERN.test(value)) {
    return strings.profile.editValidation.phoneInvalid;
  }
  return null;
}

export function validatePersonName(rawName: string): string | null {
  const name = rawName.trim();
  if (name.length === 0) {
    return strings.profile.editValidation.nameRequired;
  }
  if (/ {2}/.test(name)) {
    return strings.profile.editValidation.nameSpacing;
  }
  if (name.length > NAME_MAX_LENGTH) {
    return strings.profile.editValidation.nameTooLong.replace(
      '{max}',
      String(NAME_MAX_LENGTH),
    );
  }
  if (!PERSON_NAME_PATTERN.test(name)) {
    return strings.profile.editValidation.nameInvalid;
  }
  return null;
}

export function stripPhonePrefix(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.startsWith(COUNTRY_CODE_PREFIX)) {
    return trimmed.slice(COUNTRY_CODE_PREFIX.length);
  }
  if (trimmed.startsWith('+')) {
    return trimmed.slice(1);
  }
  return trimmed;
}
