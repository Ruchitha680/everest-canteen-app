import { timingSafeEqual } from 'node:crypto';

/**
 * Compares two strings without leaking their contents through timing.
 *
 * `timingSafeEqual` throws when the buffers differ in length, so the length
 * check happens first. The length itself is not a secret — it is derivable
 * from the input — so returning early on a mismatch is safe.
 */
export function timingSafeEquals(expected: string, provided: string): boolean {
  const expectedBytes = Buffer.from(expected, 'utf8');
  const providedBytes = Buffer.from(provided, 'utf8');
  if (expectedBytes.length !== providedBytes.length) {
    return false;
  }
  return timingSafeEqual(expectedBytes, providedBytes);
}
