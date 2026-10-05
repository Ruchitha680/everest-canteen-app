const DEFAULT_COUNTRY_CODE = '91';

const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;

const NATIONAL_MOBILE_LENGTH = 10;
const LEGACY_PREFIXED_LENGTH = NATIONAL_MOBILE_LENGTH + 1;

export class InvalidPhoneError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidPhoneError';
  }
}

function nationalDigits(phone: string): string | null {
  const trimmed = phone.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const digits = trimmed.replace(/\D/g, '');

  if (trimmed.startsWith(`+${DEFAULT_COUNTRY_CODE}`)) {
    return digits.slice(DEFAULT_COUNTRY_CODE.length);
  }
  if (trimmed.startsWith('+')) {
    return null;
  }

  return digits;
}

export function isValidIndianPhone(phone: string): boolean {
  const national = nationalDigits(phone);
  return national !== null && INDIAN_MOBILE_PATTERN.test(national);
}

export function toCanonicalIndianPhone(phone: string): string {
  const national = nationalDigits(phone);

  if (national === null || !INDIAN_MOBILE_PATTERN.test(national)) {
    throw new InvalidPhoneError(
      'Enter a valid 10-digit mobile number starting with 6-9.',
    );
  }

  return `+${DEFAULT_COUNTRY_CODE}${national}`;
}

export function normalizeIndianPhone(
  phone: string | undefined | null,
): string | undefined {
  if (typeof phone !== 'string') {
    return undefined;
  }
  const trimmed = phone.trim();
  if (trimmed.length === 0) {
    return undefined;
  }

  try {
    return toCanonicalIndianPhone(trimmed);
  } catch {
    if (trimmed.startsWith('+1')) {
      const digits = trimmed.replace(/\D/g, '');
      if (digits.length === LEGACY_PREFIXED_LENGTH) {
        const repaired = digits.slice(1);
        if (INDIAN_MOBILE_PATTERN.test(repaired)) {
          return `+${DEFAULT_COUNTRY_CODE}${repaired}`;
        }
      }
    }

    return trimmed;
  }
}
