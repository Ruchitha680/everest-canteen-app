export const radius = {
  appButton: 16,
  control: 12,
  chefCard: 22,
  card: 28,
  button: 28,
  orderReorderButton: 14.4,
  category: 32,
  statusPill: 30,
  field: 18,
  pillControl: 26,
  formControl: 16,
  ticketCard: 24,
} as const;

export type RadiusToken = keyof typeof radius;
