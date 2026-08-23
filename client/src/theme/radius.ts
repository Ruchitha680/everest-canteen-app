export const radius = {
  card: 28,
  button: 28,
  field: 14,
  category: 32,
  statusPill: 30,
  field: 18,
} as const;

export type RadiusToken = keyof typeof radius;
