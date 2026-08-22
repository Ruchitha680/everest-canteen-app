export const palette = {
  brandYellow: '#ECA508',
  accentSoft: '#F9EFDF',
  white: '#FFFFFF',
  grayBackground: '#F7F7F7',
  headingGray: '#464646',
  textGray: '#4A4A4A',
  textOnAccentInk: '#212121',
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

  darkSurface: '#1C1C1E',
  darkCard: '#2A2A2C',
  darkAccentSoft: '#3B3223',
  darkHeading: '#F5F5F5',
  darkText: '#E6E6E6',
  darkTextSecondary: '#ABABAB',
  darkMuted: '#8A8A8A',
  darkBorder: '#333333',
  darkActionBg: '#242426',
  darkGreen: '#34D399',
  darkGreenBg: '#14332A',
  darkRedBg: '#3A2220',
  darkDisabled: '#5A5A5A',
} as const;

export const lightColors = {
  background: palette.brandYellow,
  splashBackground: palette.brandYellow,
  textPrimary: palette.white,

  surface: palette.grayBackground,
  card: palette.white,

  accent: palette.brandYellow,
  price: palette.brandYellow,
  activeTab: palette.brandYellow,
  accentSoft: palette.accentSoft,
  textOnAccent: palette.textOnAccentInk,
  onSplash: palette.textOnAccentInk,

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

export const darkColors: ColorTokenMap = {
  background: palette.brandYellow,
  splashBackground: palette.darkSurface,
  textPrimary: palette.white,

  surface: palette.darkSurface,
  card: palette.darkCard,

  accent: palette.brandYellow,
  price: palette.brandYellow,
  activeTab: palette.brandYellow,
  accentSoft: palette.darkAccentSoft,
  textOnAccent: palette.white,
  onSplash: palette.darkHeading,

  heading: palette.darkHeading,
  text: palette.darkText,
  textSecondary: palette.darkTextSecondary,
  muted: palette.darkMuted,
  navMuted: palette.darkMuted,
  inactiveTab: palette.darkMuted,

  border: palette.darkBorder,
  cardBorder: palette.darkBorder,
  inactiveCategoryBorder: palette.darkBorder,
  tabBorder: palette.darkBorder,
  actionBorder: palette.darkBorder,

  actionBg: palette.darkActionBg,

  green: palette.darkGreen,
  greenBorder: palette.darkGreen,
  lightGreen: palette.darkGreenBg,
  greenText: palette.greenText,

  delete: palette.redDelete,
  deleteBorder: palette.redDelete,
  lightDelete: palette.darkRedBg,

  disabled: palette.darkDisabled,
  error: palette.errorRed,
};

export type ColorToken = keyof typeof lightColors;
export type ColorTokenMap = Record<ColorToken, `#${string}`>;
