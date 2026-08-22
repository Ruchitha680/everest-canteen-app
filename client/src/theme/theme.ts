import { darkColors, lightColors, palette } from './colors';
import { dimensions } from './dimensions';
import { fonts } from './fonts';
import { radius } from './radius';
import { shadow } from './shadow';
import { spacing } from './spacing';
import { createTypography } from './typography';

export function getTheme(scheme: 'light' | 'dark' | null | undefined) {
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
