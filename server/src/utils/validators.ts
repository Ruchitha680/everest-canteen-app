import { ProfileValidationError } from '../services/userProfileService';
import { getChefEmail } from '../config/env';

export const PERSON_NAME_PATTERN = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
export const NAME_MAX_LENGTH = 20;
export const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Guards whether an email's domain is accepted by the auth/auth-adjacent
 * endpoints. Accepts the configured Everest Engineering domain OR the configured
 * chef email (which may live on a foreign domain, e.g. gmail.com). Callers
 * should validate the email shape with EMAIL_PATTERN first. A missing chef-email
 * config simply disables that special case.
 */
export function isAcceptedEmail(
  email: string,
  opts: { everestEmailDomain: string },
): boolean {
  let chefEmail: string | undefined;
  try {
    chefEmail = getChefEmail();
  } catch {
    chefEmail = undefined;
  }

  const lowered = email.trim().toLowerCase();
  if (chefEmail && lowered === chefEmail.trim().toLowerCase()) {
    return true;
  }
  const domain = lowered.slice(lowered.lastIndexOf('@') + 1);
  return domain === opts.everestEmailDomain.toLowerCase();
}

export function validatePersonName(rawName: string): string | null {
  const name = rawName.trim();
  if (name.length === 0) {
    return 'Please enter your full name.';
  }
  if (/ {2}/.test(name)) {
    return 'Please remove extra spaces in the name.';
  }
  if (!PERSON_NAME_PATTERN.test(name)) {
    return 'Name should contain letters only.';
  }
  if (name.length > NAME_MAX_LENGTH) {
    return `Name must be ${NAME_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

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
 * Edit-profile guard: applies the Indian mobile + letter-only name rules and
 * raises the first failure as a validation error.
 */
export function assertValidProfileEdits(
  fullName: string,
  phoneNumber: string,
): void {
  const nameError = validatePersonName(fullName);
  if (nameError !== null) {
    throw new ProfileValidationError(nameError);
  }
  const phoneError = validateIndianMobile(phoneNumber);
  if (phoneError !== null) {
    throw new ProfileValidationError(phoneError);
  }
}
