import { ProfileValidationError } from '../services/userProfileService';

export const PERSON_NAME_PATTERN = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
export const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;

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
