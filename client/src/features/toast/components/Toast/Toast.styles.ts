import { Platform, StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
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

export function createStyles(
  theme: Theme,
  topInset: number,
  viewportWidth: number,
) {
  const isWeb = Platform.OS === 'web';
  const webMargin = viewportWidth < 480 ? theme.spacing.md : theme.spacing.lg;
  const compact = viewportWidth > 0 && viewportWidth < 360;
  const webWidth =
    viewportWidth > 0
      ? Math.min(420, Math.max(0, viewportWidth - webMargin * 2))
      : 420;

  return StyleSheet.create({
    container: {
      position: (isWeb ? 'fixed' : 'absolute') as 'absolute',
      top: topInset + theme.spacing.md,
      left: isWeb ? undefined : theme.spacing.sm,
      right: isWeb ? webMargin : theme.spacing.sm,
      width: isWeb ? webWidth : undefined,
      maxWidth: isWeb ? webWidth : undefined,
      minHeight: compact ? 84 : 96,
      zIndex: 9999,
      elevation: 8,
      borderRadius: theme.radius.ticketCard,
      borderLeftWidth: 4,
      paddingVertical: compact ? theme.spacing.md : theme.spacing.lg,
      paddingHorizontal: compact ? theme.spacing.md : theme.spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      gap: compact ? theme.spacing.sm : theme.spacing.md,
      shadowColor: theme.shadow.shadowColor,
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.18,
      shadowRadius: 14,
    },
    iconWrap: {
      width: compact ? 36 : 44,
      height: compact ? 36 : 44,
      borderRadius: compact ? 18 : 22,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    textWrap: {
      flex: 1,
      minWidth: 0,
      gap: theme.spacing.xs,
    },
    header: {
      fontFamily: theme.typography.family.semibold,
      fontSize: compact ? theme.typography.size.sm : theme.typography.size.md,
      lineHeight: compact
        ? theme.typography.lineHeight[14]
        : theme.typography.lineHeight[16],
    },
    message: {
      fontFamily: theme.typography.family.regular,
      fontSize: compact ? theme.typography.size.xs : theme.typography.size.sm,
      lineHeight: compact
        ? theme.typography.lineHeight[12]
        : theme.typography.lineHeight[14],
      flexShrink: 1,
    },
    dismissButton: {
      width: compact ? 28 : 32,
      height: compact ? 32 : 36,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      marginLeft: theme.spacing.xs,
    },
  });
}
