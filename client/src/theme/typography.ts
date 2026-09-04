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
    /**
     * Shared text-wrapping fragment. Forces flex text children to shrink
     * within their row/column (min-width 0) so long, space-less strings wrap
     * onto multiple lines instead of overflowing the card. On web React
     * Native already maps the text's word-wrap to break-word; combining the
     * explicit word-break with the width constraint keeps every platform
     * contained to the container's width.
     */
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
