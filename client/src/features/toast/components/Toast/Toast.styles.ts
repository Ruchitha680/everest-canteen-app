import { Platform, StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import { BREAKPOINTS, REFERENCE_WIDTH } from '../../../../utils/responsive';
import type { ToastType } from '../../types';

export function getToastPalette(theme: Theme): {
  surface: string;
  text: string;
  message: string;
  variants: Record<
    ToastType,
    { accent: string; iconBackground: string; iconColor: string }
  >;
} {
  return {
    surface: theme.colors.toastSurface,
    text: theme.colors.toastText,
    message: theme.colors.toastMessage,
    variants: {
      success: {
        accent: theme.colors.toastSuccessAccent,
        iconBackground: theme.colors.toastSuccessIconBackground,
        iconColor: theme.colors.toastSuccessAccent,
      },
      error: {
        accent: theme.colors.toastErrorAccent,
        iconBackground: theme.colors.toastErrorIconBackground,
        iconColor: theme.colors.toastErrorAccent,
      },
      info: {
        accent: theme.colors.toastInfoAccent,
        iconBackground: theme.colors.toastInfoIconBackground,
        iconColor: theme.colors.toastInfoAccent,
      },
      warning: {
        accent: theme.colors.toastWarningAccent,
        iconBackground: theme.colors.toastWarningIconBackground,
        iconColor: theme.colors.toastWarningIconColor,
      },
    },
  };
}

export interface ToastMetrics {
  isWeb: boolean;
  compact: boolean;
  phone: boolean;
  webMargin: number;
  webWidth: number;
  minHeight: number;
  paddingVertical: number;
  paddingHorizontal: number;
  gap: number;
  iconWrapSize: number;
  iconGlyphSize: number;
  dismissButtonSize: number;
  dismissGlyphSize: number;
  headerFontSize: number;
  headerLineHeight: number;
  messageFontSize: number;
  messageLineHeight: number;
}

export function getToastMetrics(
  theme: Theme,
  viewportWidth: number,
  viewportHeight: number,
): ToastMetrics {
  const { dimensions, spacing, typography } = theme;
  const isWeb = Platform.OS === 'web';
  const hasWidth = viewportWidth > 0;
  const hasHeight = viewportHeight > 0;
  const phone = hasWidth && viewportWidth < BREAKPOINTS.phone;
  const compact =
    (hasWidth && viewportWidth < BREAKPOINTS.narrowPhone) ||
    (hasHeight && viewportHeight < BREAKPOINTS.shortViewport);
  const webMargin = viewportWidth < REFERENCE_WIDTH ? spacing.md : spacing.lg;
  const webWidth = hasWidth
    ? Math.min(
        dimensions.toastMaxWidth,
        Math.max(0, viewportWidth - webMargin * 2),
      )
    : dimensions.toastMaxWidth;
  const headerFontSize = compact
    ? typography.size[14]
    : phone
      ? typography.size[15]
      : typography.size[16];
  const messageFontSize = compact
    ? typography.size[12]
    : phone
      ? typography.size[13]
      : typography.size[14];
  const iconWrapSize = compact
    ? dimensions.toastIconWrapSizeCompact
    : phone
      ? dimensions.toastIconWrapSizePhone
      : dimensions.toastIconWrapSize;
  const dismissButtonSize = compact
    ? dimensions.toastDismissButtonSizeCompact
    : phone
      ? dimensions.toastDismissButtonSizePhone
      : dimensions.toastDismissButtonSize;

  return {
    isWeb,
    compact,
    phone,
    webMargin,
    webWidth,
    minHeight: compact
      ? dimensions.toastMinHeightCompact
      : phone
        ? dimensions.toastMinHeightPhone
        : dimensions.toastMinHeight,
    paddingVertical: compact
      ? spacing.sm
      : phone
        ? spacing.sm + spacing.xs / 2
        : spacing.md,
    paddingHorizontal: compact ? spacing.md : spacing.lg,
    gap: compact || phone ? spacing.sm : spacing.md,
    iconWrapSize,
    iconGlyphSize: Math.round(iconWrapSize * dimensions.toastIconGlyphScale),
    dismissButtonSize,
    dismissGlyphSize: Math.round(
      dismissButtonSize * dimensions.toastDismissGlyphScale,
    ),
    headerFontSize,
    headerLineHeight: typography.lineHeightFor(headerFontSize),
    messageFontSize,
    messageLineHeight: typography.lineHeightFor(messageFontSize),
  };
}

export function createStyles(
  theme: Theme,
  topInset: number,
  metrics: ToastMetrics,
) {
  const { spacing, radius, shadow } = theme;

  return StyleSheet.create({
    container: {
      position: (metrics.isWeb ? 'fixed' : 'absolute') as 'absolute',
      top: topInset + spacing.md,
      left: metrics.isWeb ? undefined : spacing.sm,
      right: metrics.isWeb ? metrics.webMargin : spacing.sm,
      width: metrics.isWeb ? metrics.webWidth : undefined,
      maxWidth: metrics.isWeb ? metrics.webWidth : undefined,
      minHeight: metrics.minHeight,
      zIndex: 9999,
      elevation: 8,
      borderRadius: radius.ticketCard,
      borderLeftWidth: spacing.xs,
      paddingVertical: metrics.paddingVertical,
      paddingHorizontal: metrics.paddingHorizontal,
      flexDirection: 'row',
      alignItems: 'center',
      gap: metrics.gap,
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.18,
      shadowRadius: 14,
    },
    iconWrap: {
      width: metrics.iconWrapSize,
      height: metrics.iconWrapSize,
      borderRadius: metrics.iconWrapSize / 2,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    textWrap: {
      flex: 1,
      minWidth: 0,
      gap: spacing.xs,
    },
    header: {
      fontFamily: theme.typography.family.semibold,
      fontSize: metrics.headerFontSize,
      lineHeight: metrics.headerLineHeight,
    },
    message: {
      fontFamily: theme.typography.family.regular,
      fontSize: metrics.messageFontSize,
      lineHeight: metrics.messageLineHeight,
      flexShrink: 1,
    },
    dismissButton: {
      width: metrics.dismissButtonSize,
      height: metrics.dismissButtonSize,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      marginLeft: spacing.xs,
    },
  });
}
