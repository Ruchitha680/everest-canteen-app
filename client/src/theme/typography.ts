import type { ColorTokenMap } from './colors';
import { fonts } from './fonts';

const sizes = {
  12: 12,
  14: 14,
  16: 16,
  18: 18,
  20: 20,
  24: 24,
  28: 28,
  32: 32,
  40: 40,
  48: 48,
} as const;

const lineHeights = {
  12: 16,
  14: 20,
  16: 22,
  18: 24,
  20: 26,
  24: 32,
  28: 36,
  32: 40,
  40: 48,
  48: 56,
} as const;

export function createTypography(colors: ColorTokenMap) {
  const role = (
    fontFamily: string,
    fontSize: keyof typeof sizes,
    color: string,
    letterSpacing = 0,
  ) => ({
    fontFamily,
    fontSize: sizes[fontSize],
    lineHeight: lineHeights[fontSize],
    letterSpacing,
    color,
    minWidth: 0,
    wordBreak: 'break-word',
    overflowWrap: 'break-word',
  });

  const textStyles = {
    screenTitle: role(fonts.bold, 20, colors.heading, -0.2),
    screenTitleWide: role(fonts.bold, 24, colors.heading, -0.25),
    sectionTitle: role(fonts.semibold, 18, colors.heading, -0.1),
    cardTitle: role(fonts.semibold, 16, colors.text),
    body: role(fonts.regular, 14, colors.text),
    smallBody: role(fonts.regular, 14, colors.muted),
    caption: role(fonts.regular, 12, colors.muted, 0.1),
    label: role(fonts.medium, 14, colors.heading, 0.1),
    button: role(fonts.semibold, 14, colors.onPrimary, 0.1),
    badge: role(fonts.medium, 12, colors.text, 0.15),
    price: role(fonts.bold, 18, colors.accent),
    input: role(fonts.regular, 16, colors.text),
    link: role(fonts.medium, 14, colors.focus, 0.1),
    error: role(fonts.medium, 14, colors.error),
    toastTitle: role(fonts.bold, 16, colors.text),
    toastBody: role(fonts.regular, 14, colors.text),
    appTitle: role(fonts.extrabold, 48, colors.onSplash, -0.4),
    appTagline: role(fonts.medium, 16, colors.onSplash),
    greeting: role(fonts.bold, 20, colors.heading, -0.2),
    subtitle: role(fonts.regular, 14, colors.muted),
    nav: role(fonts.regular, 14, colors.text),
    sectionHeading: role(fonts.semibold, 18, colors.heading, -0.1),
    modalHeading: role(fonts.semibold, 18, colors.heading, -0.1),
    fieldLabel: role(fonts.medium, 14, colors.heading, 0.1),
    itemTitle: role(fonts.semibold, 16, colors.text),
    description: role(fonts.regular, 14, colors.muted),
    categoryTab: role(fonts.semibold, 14, colors.text),
    categoryHeading: role(fonts.semibold, 18, colors.heading, -0.1),
  } as const;

  return {
    family: {
      regular: fonts.regular,
      medium: fonts.medium,
      semibold: fonts.semibold,
      bold: fonts.bold,
      extrabold: fonts.extrabold,
      display: fonts.bold,
    },
    size: {
      ...sizes,
      xs: sizes[12],
      sm: sizes[14],
      md: sizes[16],
      lg: sizes[20],
      xl: sizes[24],
      xxl: sizes[32],
    },
    lineHeight: lineHeights,
    letterSpacing: { tight: -0.2, normal: 0, wide: 0.1 },
    iconSize: { sm: 16, md: 20, lg: 24, xl: 32 },
    wrap: {
      flexShrink: 1,
      minWidth: 0,
      wordBreak: 'break-word',
      overflowWrap: 'break-word',
    } as const,
    textStyles,
  } as const;
}

export type Typography = ReturnType<typeof createTypography>;
