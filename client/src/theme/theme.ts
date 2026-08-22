import { colors, palette } from './colors';
import { dimensions } from './dimensions';
import { fonts } from './fonts';
import { radius } from './radius';
import { shadow } from './shadow';
import { spacing } from './spacing';
import { typography } from './typography';

export const theme = {
  palette,
  colors,
  fonts,
  typography,
  spacing,
  radius,
  dimensions,
  shadow,
} as const;

export type Theme = typeof theme;
