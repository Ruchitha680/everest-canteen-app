/**
 * Canonical in-app phone format: "+91" + 10-digit Indian mobile
 * (e.g. +919812345678).
 *
 * Stored profile phone numbers have drifted between a bare national number
 * (8123674699), a legacy "+1"-prefixed payload (+18123674699), and E.164
 * Indian (+917981525306). This normalizes any of those to the canonical
 * Indian E.164 form so the chef-facing order cards display consistently.
 */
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

  // Already a full Indian E.164 number (explicit +91 stays as-is).
  if (trimmed.startsWith('+91') && /^[6-9]\d{9}$/.test(digits.slice(2))) {
    return `+91${digits.slice(2)}`;
  }

  // 10-digit national Indian mobile (no country prefix) → add +91.
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }

  // Legacy "+1"-prefixed payload enclosing a 10-digit Indian mobile.
  // Indians added with the old codegen got +1 instead of +91; the embedded
  // digits are still a valid Indian number (11 digits total = 1 + 10-digit).
  if (
    trimmed.startsWith('+1') &&
    digits.length === 11 &&
    /^[6-9]\d{9}$/.test(digits.slice(1))
  ) {
    return `+91${digits.slice(1)}`;
  }

  // +91 prefix but non-standard 10-digit → keep the canonical prefix anyway.
  if (trimmed.startsWith('+91') && digits.length === 12) {
    return `+91${digits.slice(2)}`;
  }

  // Fall through: leave an unrecognized number untouched rather than guess.
  return trimmed;
}
