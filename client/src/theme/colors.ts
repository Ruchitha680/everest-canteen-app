export const palette = {
  brandYellow: '#ECA508',
  accentSoft: '#F9EFDF',
  white: '#FFFFFF',
  grayBackground: '#F7F7F7',
  headingGray: '#464646',
  textGray: '#4A4A4A',
  textSecondaryGray: '#666666',
  mutedGray: '#9E9E9E',
  borderCream: '#EDE8E2',
  disabledGray: '#C9C9C9',
  greenDark: '#065F46',
  greenLight: '#D1FAE5',
  greenText: '#6EE7B7',
  redDelete: '#DE615D',
  redBorder: '#EFA7A6',
  redLight: '#F9E2E2',
  errorRed: '#F05757',
} as const;

export const colors = {
  background: palette.brandYellow,
  textPrimary: palette.white,

  surface: palette.grayBackground,
  card: palette.white,

  accent: palette.brandYellow,
  price: palette.brandYellow,
  activeTab: palette.brandYellow,
  accentSoft: palette.accentSoft,
  textOnAccent: palette.white,

  heading: palette.headingGray,
  text: palette.textGray,
  textSecondary: palette.textSecondaryGray,
  muted: palette.mutedGray,
  navMuted: palette.mutedGray,
  inactiveTab: palette.mutedGray,

  border: palette.borderCream,
  cardBorder: palette.borderCream,
  inactiveCategoryBorder: palette.borderCream,
  tabBorder: palette.borderCream,
  actionBorder: palette.borderCream,

  actionBg: palette.grayBackground,

  green: palette.greenDark,
  greenBorder: palette.greenDark,
  lightGreen: palette.greenLight,
  greenText: palette.greenText,

  delete: palette.redDelete,
  deleteBorder: palette.redBorder,
  lightDelete: palette.redLight,

  disabled: palette.disabledGray,
  error: palette.errorRed,
} as const;

export type ColorToken = keyof typeof colors;
