export const radius = {
  control: 12,
  card: 28,
  button: 28,
  category: 32,
  statusPill: 30,
  field: 18,
  ticketCard: 24,
} as const;

export type RadiusToken = keyof typeof radius;
