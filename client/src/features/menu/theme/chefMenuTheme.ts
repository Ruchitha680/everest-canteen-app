import { darkColors, type ColorTokenMap } from '../../../theme/colors';
import { getTheme, type Theme } from '../../../theme/theme';
import { createTypography } from '../../../theme/typography';

const chefColors = {
  ...darkColors,

  loadingBackground: '#1C1C1C',
  surface: '#1C1C1C',
  pageBg: '#1C1C1C',
  card: '#303030',
  searchBg: '#292929',
  actionBg: '#292929',
  trackBg: '#292929',

  accent: '#F5B313',
  accentSoft: 'rgba(245, 179, 19, 0.14)',
  primary: '#F5B313',
  onPrimary: '#1C1C1C',
  textOnAccent: '#1C1C1C',
  focus: '#F5B313',
  focusE: '#F5B313',

  heading: '#FFFFFF',
  text: '#FFFFFF',
  textSecondary: '#A0A0A0',
  muted: '#8A8A8A',
  placeholder: '#8A8A8A',

  border: '#3A3A3A',
  cardBorderWarm: '#3A3A3A',
  borderSoft: '#333333',
  inputBorder: '#3A3A3A',
  inputFocus: '#F5B313',

  delete: '#F05B64',
  deleteBorder: 'rgba(240, 91, 100, 0.5)',
  lightDelete: 'rgba(240, 91, 100, 0.12)',
  error: '#F05B64',
  danger: '#F05B64',

  green: '#20C997',
  lightGreen: 'rgba(32, 201, 151, 0.14)',
  success: '#20C997',

  disabled: '#5A5A5A',
  disabledSurface: '#3A3A3A',
} as const;

export const chefMenuColors = chefColors;

export const chefMenuTones = {
  availableTint: '#FBEFC9',
  availableBorder: '#E9CF8A',
  availableInk: '#B8860B',
} as const;

export const chefMenuTheme: Theme = {
  ...getTheme('dark'),
  colors: chefColors as unknown as Theme['colors'],
  typography: createTypography(chefColors as unknown as ColorTokenMap),
};
