import { darkColors, lightColors, palette } from './colors';
import { dimensions } from './dimensions';
import { fonts } from './fonts';
import { radius } from './radius';
import { shadow } from './shadow';
import { spacing } from './spacing';
import type { ColorSchemeName } from 'react-native';
import { createTypography } from './typography';

export function getTheme(scheme: ColorSchemeName | null | undefined) {
  const colors = scheme === 'dark' ? darkColors : lightColors;
  return {
    palette,
    colors,
    fonts,
    typography: createTypography(colors),
    spacing,
    radius,
    dimensions,
    shadow,
  } as const;
}

export type Theme = ReturnType<typeof getTheme>;
