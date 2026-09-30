/**
 * Coercion helpers for untrusted webhook and provider payloads.
 *
 * Razorpay responses and webhook bodies arrive as `unknown` after
 * `response.json()`, so every field is read through one of these before use.
 */

/**
 * Returns the trimmed string, or `undefined` when the value is not a string or
 * is blank after trimming.
 */
export function asNonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined;
}

/**
 * As {@link asNonEmptyString}, lower-cased. Used for enum-like fields such as
 * refund status, which the codebase compares against lower-case literals.
 */
export function asNonEmptyLowercaseString(
  value: unknown,
): string | undefined {
  return asNonEmptyString(value)?.toLowerCase();
}

/**
 * Returns the value as a rounded finite number, or `undefined` for anything
 * else (including `NaN` and `Infinity`).
 */
export function asRoundedAmount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(value)
    : undefined;
}
