export const colors = {
  brandPrimary: '#2E7D32',
  brandSecondary: '#F59E0B',
  background: '#FFFFFF',
  surface: '#F5F7FA',
  textPrimary: '#111827',
  textSecondary: '#6B7280',
} as const;

export type ThemeColor = keyof typeof colors;
