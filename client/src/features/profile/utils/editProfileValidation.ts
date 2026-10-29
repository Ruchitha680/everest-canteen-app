import strings from '../../../constants/strings.json';
import { DEFAULT_COUNTRY_CODE } from '../../../constants/phone';
import {
  stripPhonePrefix,
  validateIndianMobile,
  validatePersonName,
} from '../../../utils/validation';
import type { ProfileView } from '../types';

export interface ProfileFieldErrors {
  fullName?: string;
  phoneNumber?: string;
}

export function validateFullName(value: string): string | undefined {
  return validatePersonName(value) ?? undefined;
}

export function validatePhoneNumber(value: string): string | undefined {
  const phone = value.trim();
  if (phone.length === 0) {
    return strings.profile.editValidation.phoneRequired;
  }
  const sharedError = validateIndianMobile(stripPhonePrefix(phone));
  return sharedError ? strings.profile.editValidation.phoneInvalid : undefined;
}

export function normalizePhoneInput(value: string): string {
  const digits = value.replace(/\D+/g, '');
  return digits.length === DEFAULT_COUNTRY_CODE.length + 10 &&
    digits.startsWith(DEFAULT_COUNTRY_CODE)
    ? digits.slice(DEFAULT_COUNTRY_CODE.length)
    : digits;
}

export function toEditablePhoneNumber(
  phoneNumber: string | null | undefined,
): string {
  return phoneNumber ? stripPhonePrefix(phoneNumber) : '';
}

export function hasProfileChanges(
  profile: ProfileView,
  fullName: string,
  phoneNumber: string,
): boolean {
  const originalPhone = stripPhonePrefix(profile.phoneNumber ?? '');
  const nameChanged = fullName.trim() !== (profile.displayName ?? '').trim();
  const phoneChanged = phoneNumber.trim() !== originalPhone.trim();
  return nameChanged || phoneChanged;
}
