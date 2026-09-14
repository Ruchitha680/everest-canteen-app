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
  focusE: string;
  /** Soft pink fill for secondary destructive actions (e.g. Sign Out). */
  deleteSoft: string;
  /** Coral/red ink used on destructive actions. */
  deleteAccent: string;
  /** Border for outline-style destructive actions. */
  deleteEdge: string;
  /** Warning icon color. */
  warning: string;
  /** Warning background fill. */
  warningBackground: string;
  /** Warning text color. */
  warningText: string;
}

export const palette = {
  brandYellow: '#E3A73B',
  brandHeader: '#ECA508',
  badgeTintLight: '#eec97a',
  introMutedLight: '#A5A5A5',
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
  successGreen: '#12B886',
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

  focusDeep: '#8A5F06',
  focusTint: '#e3ba62',
  inkOnYellow: '#2B2106',
  placeholderOnYellow: '#8A6A1C',
  placeholderLight: '#9A9A9A',
  actionInkOnYellow: '#6B4A03',
  disabledOnYellow: '#EBD9AC',
  errorText: '#B3261E',
  focusTintDark: '#f6d07f',
  placeholderDark: '#8C8C8C',
  actionInkDark: '#1F1602',
  dangerSoftDark: '#F2B8B5',

  ordersPageBgLight: '#F8F8F7',
  ordersBorderWarmLight: '#E9E3DC',
  ordersBorderSoftLight: '#EDE8E1',
  ordersPillCreamLight: '#FFF1DC',
  ordersTotalCreamLight: '#FFF2DE',
  ordersOrangeDeepLight: '#F2A300',
  ordersOrangeValueLight: '#E99D00',
  ordersTrackBgLight: '#FAFAFA',

  legalBlueBg: '#EBF5FF',
  legalBlueIcon: '#4A90D9',
  legalGreenBg: '#E8F8F0',
  legalGreenIcon: '#2E9E6A',
  legalOrangeBg: '#FFF3E6',
  legalOrangeIcon: '#D4883A',
  legalPurpleBg: '#F0EBF8',
  legalPurpleIcon: '#7B5EA7',

  darkLegalBlueBg: '#1A2A3D',
  darkLegalBlueIcon: '#6AADE4',
  darkLegalGreenBg: '#152E24',
  darkLegalGreenIcon: '#4DBF8A',
  darkLegalOrangeBg: '#332818',
  darkLegalOrangeIcon: '#E8A85C',
  darkLegalPurpleBg: '#262038',
  darkLegalPurpleIcon: '#9B7EC7',

  autofillBlueLight: '#E8F0FE', // Soft browser-style autofill tint (light).
  autofillBlueDark: '#2E3A52', // Muted navy autofill tint that fits dark cards.
  inputBorderLight: '#000000',
  inputFocusLight: '#2E6FF2',
  inputFocusDark: '#6AA5FF',
} as const;

export const lightColors = {
  background: palette.brandYellow,
  splashBackground: palette.brandYellow,
  loadingBackground: palette.brandYellow,
  textPrimary: palette.white,

  surface: palette.grayBackground,
  card: palette.white,

  accent: palette.brandYellow,
  price: palette.brandYellow,
  activeTab: palette.brandYellow,
  accentSoft: palette.accentSoft,
  textOnAccent: palette.white,
  onSplash: palette.textOnAccentInk,

  brandHeader: palette.brandHeader,
  badgeTint: palette.badgeTintLight,
  introTitle: palette.textGray,
  introMuted: palette.introMutedLight,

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
  success: palette.successGreen,

  delete: palette.redDelete,
  deleteBorder: palette.redBorder,
  lightDelete: palette.redLight,

  disabled: palette.disabledGray,
  error: palette.errorRed,

  focus: palette.focusDeep,
  focusE: palette.focusTint,
  textOnSurface: palette.inkOnYellow,
  placeholder: palette.placeholderLight,
  primary: palette.white,
  onPrimary: palette.actionInkOnYellow,
  disabledSurface: palette.disabledOnYellow,
  danger: palette.errorText,

  pageBg: palette.ordersPageBgLight,
  cardBorderWarm: palette.ordersBorderWarmLight,
  borderSoft: palette.ordersBorderSoftLight,
  pillCream: palette.ordersPillCreamLight,
  totalCream: palette.ordersTotalCreamLight,
  orangeDeep: palette.ordersOrangeDeepLight,
  orangeValue: palette.ordersOrangeValueLight,
  trackBg: palette.ordersTrackBgLight,

  warning: palette.brandYellow,
  warningBackground: palette.ordersPillCreamLight,
  warningText: palette.focusDeep,

  overlay: 'rgba(0,0,0,0.4)',
  legalBlueBg: palette.legalBlueBg,
  legalBlueIcon: palette.legalBlueIcon,
  legalGreenBg: palette.legalGreenBg,
  legalGreenIcon: palette.legalGreenIcon,
  legalOrangeBg: palette.legalOrangeBg,
  legalOrangeIcon: palette.legalOrangeIcon,
  legalPurpleBg: palette.legalPurpleBg,
  legalPurpleIcon: palette.legalPurpleIcon,
  inputBorder: palette.inputBorderLight,
  inputFocus: palette.inputFocusLight,
} as const;

export const darkColors = {
  background: palette.brandYellow,
  splashBackground: palette.brandYellow,
  loadingBackground: palette.darkSurface,
  textPrimary: palette.white,

  surface: palette.darkSurface,
  card: palette.darkCard,

  accent: palette.brandYellow,
  price: palette.brandYellow,
  activeTab: palette.brandYellow,
  accentSoft: palette.darkAccentSoft,
  textOnAccent: palette.white,
  onSplash: palette.white,

  brandHeader: palette.brandHeader,
  badgeTint: palette.focusTintDark,
  introTitle: palette.darkHeading,
  introMuted: palette.darkTextSecondary,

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
  success: palette.darkGreen,

  delete: palette.redDelete,
  deleteBorder: palette.redDelete,
  lightDelete: palette.darkRedBg,

  disabled: palette.darkDisabled,
  error: palette.errorRed,

  // Extended semantic tokens
  focus: palette.brandYellow,
  focusE: palette.focusTintDark,
  textOnSurface: palette.darkHeading,
  placeholder: palette.placeholderDark,
  primary: palette.brandYellow,
  onPrimary: palette.actionInkDark,
  disabledSurface: palette.darkBorder,
  danger: palette.dangerSoftDark,

  pageBg: palette.darkSurface,
  cardBorderWarm: palette.darkBorder,
  borderSoft: palette.darkBorder,
  pillCream: palette.darkAccentSoft,
  totalCream: palette.darkAccentSoft,
  orangeDeep: palette.brandYellow,
  orangeValue: palette.focusTintDark,
  trackBg: palette.darkCard,

  warning: palette.brandYellow,
  warningBackground: palette.darkAccentSoft,
  warningText: palette.focusTintDark,

  overlay: 'rgba(0,0,0,0.6)',
  legalBlueBg: palette.darkLegalBlueBg,
  legalBlueIcon: palette.darkLegalBlueIcon,
  legalGreenBg: palette.darkLegalGreenBg,
  legalGreenIcon: palette.darkLegalGreenIcon,
  legalOrangeBg: palette.darkLegalOrangeBg,
  legalOrangeIcon: palette.darkLegalOrangeIcon,
  legalPurpleBg: palette.darkLegalPurpleBg,
  legalPurpleIcon: palette.darkLegalPurpleIcon,
  inputBorder: palette.white,
  inputFocus: palette.inputFocusDark,
} as const;

export type ColorToken = keyof typeof lightColors;
export type ColorTokenMap = Record<ColorToken, string>;

export const light: Palette = {
  background: '#F7F7F7',
  surface: '#FFFFFF',
  border: '#E0E0E0',
  focus: '#ECA508',
  focusE: '#eec97a',
  textPrimary: '#2B2B2B',
  textOnSurface: '#2B2B2B',
  textSecondary: '#707070',
  placeholder: '#9A9A9A',
  primary: '#ECA508',
  onPrimary: '#FFFFFF',
  disabledSurface: '#E8E8E8',
  danger: '#B3261E',
  deleteSoft: '#F9E2E2',
  deleteAccent: '#DE615D',
  deleteEdge: '#EFA7A6',
  warning: '#E99D00',
  warningBackground: '#FFF1DC',
  warningText: '#92600A',
};

export const dark: Palette = {
  background: '#171717',
  surface: '#232323',
  border: '#3A3A3A',
  focus: '#ECA508',
  focusE: '#f6d07f',
  textPrimary: '#FFFFFF',
  textOnSurface: '#F5F5F5',
  textSecondary: '#B5B5B5',
  placeholder: '#8C8C8C',
  primary: '#ECA508',
  onPrimary: '#FFFFFF',
  disabledSurface: '#333333',
  danger: '#F2B8B5',
  deleteSoft: '#3A2220',
  deleteAccent: '#F2B8B5',
  deleteEdge: '#DE615D',
  warning: '#F6D07F',
  warningBackground: '#3B3223',
  warningText: '#F6D07F',
};

export const colors = {
  light,
  dark,
} as const;
