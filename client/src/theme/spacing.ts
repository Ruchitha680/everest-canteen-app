export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,

  s: 8,
  m: 16,
  l: 24,
} as const;

export const radius = {
  m: 12,
} as const;

export type SpacingToken = keyof typeof spacing;
