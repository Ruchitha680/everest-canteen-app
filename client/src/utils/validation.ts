import type { EmailFormatErrorKey } from '../types';

export interface EmailValidationResult {
  valid: boolean;
  errorKey?: EmailFormatErrorKey;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;
const PERSON_NAME_PATTERN = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
export const NAME_MAX_LENGTH = 13;

function getConfiguredDomain(): string {
  return (process.env.EXPO_PUBLIC_USER_DOMAIN ?? '').trim();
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

/**
 * Accepts @everest.engineering emails OR the configured chef email.
 * Used by the forgot-password flow so the chef can reset their password.
 */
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

/**
 * Shared Indian mobile validation: expects a bare 10-digit number starting
 * with 6–9. Both registration and profile-edit screens reuse this.
 */
export function validateIndianMobile(rawNumber: string): string | null {
  const value = rawNumber.trim();
  if (value.length === 0) {
    return 'Please enter your mobile number.';
  }
  if (!INDIAN_MOBILE_PATTERN.test(value)) {
    return 'Enter a valid 10-digit mobile number starting with 6-9.';
  }
  return null;
}

/**
 * Shared person-name validation: letters and single spaces only.
 */
export function validatePersonName(rawName: string): string | null {
  const name = rawName.trim();
  if (name.length === 0) {
    return 'Please enter your full name.';
  }
  if (/ {2}/.test(name)) {
    return 'Please remove extra spaces in the name.';
  }
  if (name.length > NAME_MAX_LENGTH) {
    return `Name must be ${NAME_MAX_LENGTH} characters or fewer`;
  }
  if (!PERSON_NAME_PATTERN.test(name)) {
    return 'Name should contain letters only.';
  }
  return null;
}

/**
 * Strips country-code prefix (+91, +1, etc.) returning bare digits.
 * Used by profile-edit to normalize phone before sending to the server.
 */
export function stripPhonePrefix(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.startsWith('+91')) {
    return trimmed.slice(3);
  }
  if (trimmed.startsWith('+')) {
    return trimmed.slice(1);
  }
  return trimmed;
}
