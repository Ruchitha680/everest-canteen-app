export const spacing = {
  xs: 4,
  s: 8,
  m: 16,
  l: 24,
} as const;

export type SpacingToken = keyof typeof spacing;
