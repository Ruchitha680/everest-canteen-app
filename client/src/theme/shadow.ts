import { palette } from './colors';

const lightShadow = {
  shadowColor: '#25231F',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.08,
  shadowRadius: 3,
  elevation: 1,
  boxShadow: '0px 1px 3px rgba(37, 35, 31, 0.08)',
} as const;

const darkShadow = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.45,
  shadowRadius: 6,
  elevation: 2,
  boxShadow:
    '0px 0px 0px 1px rgba(245, 237, 226, 0.10), 0px 2px 6px rgba(0, 0, 0, 0.45)',
} as const;

const splashLogoShadowLight = {
  shadowColor: palette.splashDotBright,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.2,
  shadowRadius: 20,
  elevation: 4,
  boxShadow: '0px 8px 20px rgba(235, 165, 8, 0.20)',
} as const;

const splashLogoShadowDark = {
  shadowColor: palette.black,
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.45,
  shadowRadius: 16,
  elevation: 4,
  boxShadow: '0px 8px 16px rgba(0, 0, 0, 0.45)',
} as const;

export function getShadow(isDark: boolean) {
  return isDark ? darkShadow : lightShadow;
}

export function getProfileCardShadow(isDark: boolean) {
  return isDark ? {} : lightShadow;
}

export function getSplashLogoShadow(isDark: boolean) {
  return isDark ? splashLogoShadowDark : splashLogoShadowLight;
}

export type ShadowToken = ReturnType<typeof getShadow>;
