export function asNonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined;
}

export function asNonEmptyLowercaseString(value: unknown): string | undefined {
  return asNonEmptyString(value)?.toLowerCase();
}

export function asRoundedAmount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(value)
    : undefined;
}
