export interface Palette {
  background: string;
  surface: string;
  border: string;
  focus: string;
  textPrimary: string;
  textOnSurface: string;
  textSecondary: string;
  placeholder: string;
  primary: string;
  onPrimary: string;
  disabledSurface: string;
  danger: string;
}

export const palette = {
  brandYellow: '#E3A73B',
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

  // Extended semantic tokens
  focus: '#8A5F06',
  textOnSurface: '#2B2106',
  placeholder: '#8A6A1C',
  primary: palette.white,
  onPrimary: '#6B4A03',
  disabledSurface: '#EBD9AC',
  danger: '#B3261E',
} as const;

export const darkColors = {
  background: palette.brandYellow,
  splashBackground: palette.brandYellow,
  textPrimary: palette.white,

  surface: palette.darkSurface,
  card: palette.darkCard,

  accent: palette.brandYellow,
  price: palette.brandYellow,
  activeTab: palette.brandYellow,
  accentSoft: palette.darkAccentSoft,
  textOnAccent: palette.white,
  onSplash: palette.white,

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

  // Extended semantic tokens
  focus: palette.brandYellow,
  textOnSurface: palette.darkHeading,
  placeholder: '#8C8C8C',
  primary: palette.brandYellow,
  onPrimary: '#1F1602',
  disabledSurface: '#333333',
  danger: '#F2B8B5',
} as const;

export type ColorToken = keyof typeof lightColors;
export type ColorTokenMap = Record<ColorToken, `#${string}`>;

// Compatibility API from the incoming branch.
// These retain the newer semantic names without removing the existing
// lightColors/darkColors token API.
export const light: Palette = {
  background: lightColors.background,
  surface: lightColors.surface,
  border: lightColors.border,
  focus: lightColors.focus,
  textPrimary: lightColors.textPrimary,
  textOnSurface: lightColors.textOnSurface,
  textSecondary: lightColors.textSecondary,
  placeholder: lightColors.placeholder,
  primary: lightColors.primary,
  onPrimary: lightColors.onPrimary,
  disabledSurface: lightColors.disabledSurface,
  danger: lightColors.danger,
};

export const dark: Palette = {
  background: palette.darkSurface,
  surface: palette.darkSurface,
  border: darkColors.border,
  focus: darkColors.focus,
  textPrimary: darkColors.textPrimary,
  textOnSurface: darkColors.textOnSurface,
  textSecondary: darkColors.textSecondary,
  placeholder: darkColors.placeholder,
  primary: darkColors.primary,
  onPrimary: darkColors.onPrimary,
  disabledSurface: darkColors.disabledSurface,
  danger: darkColors.danger,
};

export const colors = {
  light,
  dark,
} as const;
