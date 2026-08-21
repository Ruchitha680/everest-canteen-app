export const colors = {
  brandPrimary: '#ECA508',
  background: '#ECA508',
  textPrimary: '#FFFFFF',
  textSecondary: '#FFF7E0',
} as const;

export type ThemeColor = keyof typeof colors;
