import strings from '../../../constants/strings.json';
import type { RegistrationFormValues } from '../hooks/useRegistrationForm';

export type RegistrationFieldErrors = Partial<
  Record<keyof RegistrationFormValues, string>
>;

export const NAME_MAX_LENGTH = 13;
const MIN_PASSWORD_LENGTH = 8;
const UPPERCASE_PATTERN = /[A-Z]/;
const SPECIAL_CHARACTER_PATTERN = /[\p{P}\p{S}]/u;
const PHONE_DIGITS = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateFullName(value: string): string | null {
  if (!value.trim()) {
    return strings.auth.registration.fullNameRequired;
  }
  if (value.trim().length > NAME_MAX_LENGTH) {
    return strings.auth.registration.fullNameTooLong;
  }
  return null;
}

export function validateEmail(
  value: string,
  authenticatedEmail: string | null,
): string | null {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) {
    return strings.auth.registration.emailRequired;
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return strings.auth.registration.emailInvalid;
  }
  if (authenticatedEmail !== null && trimmed !== authenticatedEmail) {
    return strings.auth.registration.emailMismatch;
  }
  return null;
}

export function validatePhoneNumber(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return strings.auth.registration.phoneRequired;
  }
  if (!new RegExp(`^\\d{${PHONE_DIGITS}}$`).test(trimmed)) {
    return strings.auth.registration.phoneInvalid;
  }
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) {
    return strings.auth.registration.passwordRequired;
  }
  const hasMinimumLength = value.length >= MIN_PASSWORD_LENGTH;
  const hasUppercase = UPPERCASE_PATTERN.test(value);
  const hasSpecialCharacter = SPECIAL_CHARACTER_PATTERN.test(value);
  if (!hasMinimumLength || !hasUppercase || !hasSpecialCharacter) {
    return strings.auth.registration.passwordInvalid;
  }
  return null;
}

export function validateConfirmPassword(
  confirmPassword: string,
  password: string,
): string | null {
  if (!confirmPassword) {
    return strings.auth.registration.confirmPasswordRequired;
  }
  if (confirmPassword !== password) {
    return strings.auth.registration.passwordsDoNotMatch;
  }
  return null;
}

export function validateRegistration(
  values: RegistrationFormValues,
  authenticatedEmail: string | null = null,
): RegistrationFieldErrors {
  const errors: RegistrationFieldErrors = {};

  const fullNameError = validateFullName(values.fullName);
  if (fullNameError) {
    errors.fullName = fullNameError;
  }

  const emailError = validateEmail(values.email, authenticatedEmail);
  if (emailError) {
    errors.email = emailError;
  }

  const phoneError = validatePhoneNumber(values.phoneNumber);
  if (phoneError) {
    errors.phoneNumber = phoneError;
  }

  const passwordError = validatePassword(values.password);
  if (passwordError) {
    errors.password = passwordError;
  }

  const confirmError = validateConfirmPassword(
    values.confirmPassword,
    values.password,
  );
  if (confirmError) {
    errors.confirmPassword = confirmError;
  }

  return errors;
}
