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

  autofillBlueLight: '#E8F0FE',
  autofillBlueDark: '#2E3A52',
  inputBorderLight: '#000000',
  inputFocusLight: '#2E6FF2',
  inputFocusDark: '#6AA5FF',
  toastInfoNeutral: '#3F3F46',
} as const;

export const lightColors = {
  background: palette.brandYellow,
  splashBackground: palette.brandYellow,
  loadingBackground: palette.brandYellow,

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
  inactiveTab: palette.mutedGray,

  border: palette.borderCream,

  actionBg: palette.grayBackground,

  green: palette.greenDark,
  greenBorder: palette.greenDark,
  lightGreen: palette.greenLight,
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
  inputBorder: palette.inputBorderLight,
  inputFocus: palette.inputFocusLight,
  toastInfo: palette.toastInfoNeutral,
} as const;

export const darkColors = {
  background: palette.brandYellow,
  splashBackground: palette.brandYellow,
  loadingBackground: palette.darkSurface,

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
  inactiveTab: palette.darkMuted,

  border: palette.darkBorder,

  actionBg: palette.darkActionBg,

  green: palette.darkGreen,
  greenBorder: palette.darkGreen,
  lightGreen: palette.darkGreenBg,
  success: palette.darkGreen,

  delete: palette.redDelete,
  deleteBorder: palette.redDelete,
  lightDelete: palette.darkRedBg,

  disabled: palette.darkDisabled,
  error: palette.errorRed,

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
  inputBorder: palette.white,
  inputFocus: palette.inputFocusDark,
  toastInfo: palette.toastInfoNeutral,
} as const;

export type ColorToken = keyof typeof lightColors;
export type ColorTokenMap = Record<ColorToken, string>;
