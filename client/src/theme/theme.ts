import { darkColors, lightColors, palette } from './colors';
import { dimensions } from './dimensions';
import { motion } from './motion';
import { profile } from './profile';
import { radius } from './radius';
import { getProfileCardShadow, getShadow, getSplashLogoShadow } from './shadow';
import { spacing } from './spacing';
import { splash } from './splash';
import type { ColorSchemeName } from 'react-native';
import { createTypography } from './typography';

export function getTheme(scheme: ColorSchemeName | null | undefined) {
  const isDark = scheme === 'dark';
  const colors = isDark ? darkColors : lightColors;
  return {
    palette,
    colors,
    typography: createTypography(colors),
    spacing,
    radius,
    dimensions,
    profile,
    splash,
    shadow: getShadow(isDark),
    profileCardShadow: getProfileCardShadow(isDark),
    splashLogoShadow: getSplashLogoShadow(isDark),
    motion,
  } as const;
}

export type Theme = ReturnType<typeof getTheme>;
