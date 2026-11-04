import type { ColorTokenMap } from './colors';
import { fonts } from './fonts';

export const SCREEN_TITLE_WIDE_BREAKPOINT = 900;

export const fontSizeScale = {
  11: 11,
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

export const lineHeightScale = {
  11: 14,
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

type FontSizeToken = keyof typeof fontSizeScale;

export function lineHeightFor(fontSize: number): number {
  return (
    lineHeightScale[fontSize as FontSizeToken] ?? Math.ceil(fontSize * 1.4)
  );
}

export function createTypography(colors: ColorTokenMap) {
  const wrap = {
    flexShrink: 1,
    minWidth: 0,
    wordBreak: 'break-word',
    overflowWrap: 'break-word',
  } as const;

  const family = {
    serif: fonts.serif,
    regular: fonts.regular,
    medium: fonts.medium,
    semibold: fonts.semibold,
    bold: fonts.bold,
    extrabold: fonts.extrabold,
    icon: fonts.icons,
    display: fonts.bold,
  } as const;

  const role = (
    fontFamily: string,
    fontSize: FontSizeToken,
    color: string,
    letterSpacing = 0,
  ) => ({
    fontFamily,
    fontSize: fontSizeScale[fontSize],
    lineHeight: lineHeightScale[fontSize],
    letterSpacing,
    color,
    ...wrap,
  });

  const screenTitle = role(fonts.bold, 20, colors.heading, -0.2);
  const sectionTitle = role(fonts.semibold, 18, colors.heading, -0.1);
  const cardTitle = role(fonts.semibold, 16, colors.text);
  const body = role(fonts.regular, 14, colors.text);
  const smallBody = role(fonts.regular, 14, colors.muted);
  const label = role(fonts.medium, 14, colors.heading, 0.1);

  const textStyles = {
    screenTitle,
    screenTitleWide: role(fonts.bold, 24, colors.heading, -0.25),
    sectionTitle,
    sectionHeading: sectionTitle,
    modalHeading: sectionTitle,
    categoryHeading: sectionTitle,
    cardTitle,
    itemTitle: cardTitle,
    body,
    nav: body,
    smallBody,
    subtitle: smallBody,
    description: smallBody,
    label,
    fieldLabel: label,
    caption: role(fonts.regular, 12, colors.muted, 0.1),
    button: role(fonts.semibold, 14, colors.onPrimary, 0.1),
    badge: role(fonts.medium, 12, colors.text, 0.15),
    price: role(fonts.bold, 18, colors.accent),
    input: role(fonts.regular, 16, colors.text),
    link: role(fonts.medium, 14, colors.focus, 0.1),
    error: role(fonts.medium, 14, colors.error),
    toastTitle: role(fonts.bold, 16, colors.text),
    toastBody: role(fonts.regular, 14, colors.text),
    appTitle: role(fonts.extrabold, 48, colors.onSplash, -0.4),
    serifHeading: {
      ...role(fonts.serif, 28, colors.heading),
      fontWeight: '700' as const,
    },
    appTagline: role(fonts.medium, 16, colors.onSplash),
    greeting: screenTitle,
    categoryTab: role(fonts.semibold, 14, colors.text),
    introTitle: role(
      fonts.bold,
      24,
      colors.introTitle ?? colors.heading,
      -0.25,
    ),
    introSubtitle: role(fonts.regular, 14, colors.introMuted ?? colors.muted),
    formLabel: role(fonts.regular, 14, colors.text),
    formValue: role(fonts.regular, 14, colors.text),
    cardMeta: role(fonts.regular, 12, colors.muted),
    tableHeader: role(fonts.semibold, 12, colors.muted, 0.1),
  } as const;

  return {
    family,
    size: {
      ...fontSizeScale,
      xs: fontSizeScale[12],
      sm: fontSizeScale[14],
      md: fontSizeScale[16],
      lg: fontSizeScale[20],
      xl: fontSizeScale[24],
      xxl: fontSizeScale[32],
    },
    lineHeight: lineHeightScale,
    lineHeightFor,
    letterSpacing: { tight: -0.2, normal: 0, wide: 0.1 },
    iconSize: { sm: 16, md: 20, lg: 24, xl: 32 },
    wrap,
    textStyles,
  } as const;
}

export type Typography = ReturnType<typeof createTypography>;
