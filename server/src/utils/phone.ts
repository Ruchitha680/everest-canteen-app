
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

  const digits = trimmed.replace(/\D/g, '');

  
  if (trimmed.startsWith('+91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return `+91${digits.slice(2)}`;
  }

  
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }

  
  
  
  if (
    trimmed.startsWith('+1') &&
    digits.length === 11 &&
    /^[6-9]\d{9}$/.test(digits.slice(1))
  ) {
    return `+91${digits.slice(1)}`;
  }

  
  if (trimmed.startsWith('+91') && digits.length === 12) {
    return `+91${digits.slice(2)}`;
  }

  
  return trimmed;
}
