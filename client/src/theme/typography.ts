import type { ColorTokenMap } from './colors';
import { fonts } from './fonts';

export function createTypography(colors: ColorTokenMap) {
  return {
    family: {
      regular: fonts.regular,
      medium: fonts.medium,
      semibold: fonts.semibold,
      display: fonts.bold,
    },
    size: {
      xs: 12,
      sm: 13,
      md: 16,
      lg: 24,
      xl: 28,
      xxl: 32,
    },

    wrap: {
      flexShrink: 1,
      minWidth: 0,
      wordBreak: 'break-word',
      overflowWrap: 'break-word',
    } as const,
    textStyles: {
      appTitle: {
        fontFamily: fonts.extrabold,
        fontSize: 48,
        color: colors.onSplash,
      },
      appTagline: {
        fontFamily: fonts.medium,
        fontSize: 16,
        color: colors.onSplash,
      },
      greeting: {
        fontFamily: fonts.bold,
        fontSize: 26,
        color: colors.heading,
      },
      subtitle: {
        fontFamily: fonts.medium,
        fontSize: 14,
        color: colors.muted,
      },
      nav: {
        fontFamily: fonts.regular,
        fontSize: 14,
      },
      sectionHeading: {
        fontFamily: fonts.extrabold,
        fontSize: 22,
        color: colors.heading,
      },
      modalHeading: {
        fontFamily: fonts.heading,
        fontSize: 19.2,
        color: colors.heading,
      },
      fieldLabel: {
        fontFamily: fonts.label,
        fontSize: 13,
        color: colors.heading,
      },
      itemTitle: {
        fontFamily: fonts.extrabold,
        fontSize: 21,
        color: colors.text,
      },
      description: {
        fontFamily: fonts.medium,
        fontSize: 17,
        color: colors.muted,
      },
      price: {
        fontFamily: fonts.extrabold,
        fontSize: 25,
        color: colors.accent,
      },
      categoryTab: {
        fontFamily: fonts.semibold,
        fontSize: 15,
      },
      categoryHeading: {
        fontFamily: fonts.extrabold,
        fontSize: 18,
        color: colors.heading,
      },
    },
  } as const;
}

export type Typography = ReturnType<typeof createTypography>;

export const typography = {
  family: {
    regular: fonts.regular,
    semibold: fonts.semibold,
  },
  size: {
    sm: 13,
    md: 16,
    lg: 24,
    xl: 32,
  },
} as const;
