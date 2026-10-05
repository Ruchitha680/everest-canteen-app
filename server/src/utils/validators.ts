import { ProfileValidationError } from '../services/userProfileService';
import { getChefEmail } from '../config/env';
import { isValidIndianPhone } from './phone';

export const PERSON_NAME_PATTERN = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
export const NAME_MAX_LENGTH = 20;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

export function assertValidProfileEdits(
  fullName: string,
  phoneNumber: string,
): void {
  const nameError = validatePersonName(fullName);
  if (nameError !== null) {
    throw new ProfileValidationError(nameError);
  }
  if (!isValidIndianPhone(phoneNumber)) {
    throw new ProfileValidationError(
      'Enter a valid 10-digit mobile number starting with 6-9.',
    );
  }
}
