export function formatOrderAmount(amountPaise: number | undefined): string {
  const paise =
    typeof amountPaise === 'number' &&
    Number.isFinite(amountPaise) &&
    amountPaise > 0
      ? amountPaise
      : 0;
  return `₹${(paise / 100).toFixed(2)}`;
}

export function interpolateOrderAmount(
  template: string,
  amountPaise: number | undefined,
): string {
  return template.replace('{amount}', formatOrderAmount(amountPaise));
}
