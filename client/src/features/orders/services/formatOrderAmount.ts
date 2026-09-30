/**
 * Formats a paise amount as a rupee string for user-facing refund copy.
 * Falls back to the zero-rupee form for non-positive or invalid input so a
 * dialog can never render "₹NaN" or a negative refund.
 */
export function formatOrderAmount(amountPaise: number | undefined): string {
  const paise =
    typeof amountPaise === 'number' &&
    Number.isFinite(amountPaise) &&
    amountPaise > 0
      ? amountPaise
      : 0;
  return `₹${(paise / 100).toFixed(2)}`;
}

/**
 * Substitutes the `{amount}` token in a user-facing string with a formatted
 * rupee amount. Templates without the token are returned unchanged, so it is
 * always safe to run refund copy through this.
 */
export function interpolateOrderAmount(
  template: string,
  amountPaise: number | undefined,
): string {
  return template.replace('{amount}', formatOrderAmount(amountPaise));
}
