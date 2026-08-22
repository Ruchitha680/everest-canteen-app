import { colors } from './colors';
import { fonts } from './fonts';

export const typography = {
  family: {
    regular: fonts.regular,
    medium: fonts.medium,
    semibold: fonts.semibold,
  },
  size: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 24,
    xl: 28,
    xxl: 32,
  },
  textStyles: {
    greeting: { fontFamily: fonts.bold, fontSize: 26, color: colors.heading },
    subtitle: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
    nav: { fontFamily: fonts.regular, fontSize: 14 },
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
    price: { fontFamily: fonts.extrabold, fontSize: 25, color: colors.accent },
    categoryTab: { fontFamily: fonts.semibold, fontSize: 15 },
    categoryHeading: {
      fontFamily: fonts.extrabold,
      fontSize: 18,
      color: colors.heading,
    },
  },
} as const;

export type TypographyToken = keyof typeof typography;
