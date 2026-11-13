import type { ColorTokenMap } from './colors';
import { fonts } from './fonts';

export const SCREEN_TITLE_WIDE_BREAKPOINT = 900;

export const fontSizeScale = {
  11: 11,
  12: 12,
  13: 13,
  14: 14,
  15: 15,
  16: 16,
  17: 17,
  18: 18,
  20: 20,
  22: 22,
  24: 24,
  28: 28,
  30: 30,
  32: 32,
  36: 36,
  40: 40,
  48: 48,
} as const;

export const lineHeightScale = {
  11: 14.3,
  12: 16.8,
  13: 18.2,
  14: 19.6,
  15: 22.5,
  16: 24,
  17: 24,
  18: 23.4,
  20: 26,
  22: 26.4,
  24: 28.8,
  28: 33.6,
  30: 36,
  32: 40,
  36: 43.2,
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
    display: fonts.display,
    displayRegular: fonts.displayRegular,
    displayMedium: fonts.displayMedium,
    displayBold: fonts.displayBold,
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

  const displayXL = role(fonts.display, 30, colors.heading);
  const heading1 = role(fonts.display, 28, colors.heading);
  const heading2 = role(fonts.display, 24, colors.heading);
  const heading3 = role(fonts.display, 22, colors.heading);
  const dialogTitle = role(fonts.display, 20, colors.heading);
  const cardTitle = role(fonts.semibold, 18, colors.text);
  const bodyL = role(fonts.regular, 16, colors.text);
  const bodyM = role(fonts.semibold, 15, colors.text);
  const bodyS = role(fonts.regular, 14, colors.textSecondary);
  const label = role(fonts.medium, 13, colors.heading);
  const caption = role(fonts.medium, 12, colors.muted);
  const micro = role(fonts.medium, 11, colors.text);
  const headerSubtitle = role(fonts.medium, 14, colors.muted);

  const textStyles = {
    displayXL,
    heading1,
    heading2,
    heading3,
    dialogTitle,
    bodyL,
    bodyM,
    bodyS,
    micro,
    screenTitle: heading2,
    screenTitleWide: heading1,
    sectionTitle: heading3,
    sectionHeading: heading3,
    modalHeading: dialogTitle,
    categoryHeading: heading1,
    cardTitle,
    itemTitle: bodyL,
    body: bodyL,
    nav: bodyM,
    smallBody: bodyS,
    subtitle: bodyS,
    description: bodyS,
    label,
    fieldLabel: caption,
    caption,
    button: role(fonts.semibold, 15, colors.onPrimary),
    badge: micro,
    price: role(fonts.semibold, 18, colors.accent),
    input: bodyL,
    link: role(fonts.medium, 14, colors.focus),
    error: role(fonts.medium, 14, colors.error),
    toastTitle: role(fonts.semibold, 16, colors.text),
    toastBody: bodyS,
    appTitle: role(fonts.display, 48, colors.textOnAccent),
    splashTitle: role(fonts.displayBold, 28, colors.splashTitle),
    splashTagline: role(fonts.regular, 16, colors.splashTagline),
    serifHeading: role(fonts.display, 28, colors.heading),
    appTagline: role(fonts.medium, 16, colors.textOnAccent),
    greeting: heading2,
    headerGreeting: heading1,
    headerGreetingCompact: heading2,
    headerSubtitle,
    categoryTab: role(fonts.semibold, 13, colors.text),
    introTitle: role(fonts.display, 24, colors.introTitle ?? colors.heading),
    introSubtitle: role(fonts.regular, 14, colors.introMuted ?? colors.muted),
    formLabel: label,
    formValue: bodyL,
    cardMeta: caption,
    tableHeader: caption,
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
