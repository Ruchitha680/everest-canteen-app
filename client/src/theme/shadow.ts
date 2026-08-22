export const shadow = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.02,
  shadowRadius: 8,
  elevation: 2,
} as const;

export type ShadowToken = typeof shadow;
