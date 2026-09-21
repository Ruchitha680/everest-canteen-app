import { Platform, StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { ToastType } from '../../types';

export function getToastPalette(
  theme: Theme,
): Record<ToastType, { background: string }> {
  return {
    success: {
      background: theme.colors.success,
    },
    error: {
      background: theme.colors.error,
    },
    info: {
      background: theme.colors.toastInfo,
    },
    warning: {
      background: theme.colors.warning,
    },
  };
}

export function createStyles(theme: Theme, topInset: number) {
  const isWeb = Platform.OS === 'web';

  return StyleSheet.create({
    container: {
      position: (isWeb ? 'fixed' : 'absolute') as 'absolute',
      top: topInset + theme.spacing.md,
      left: isWeb ? undefined : theme.spacing.sm,
      right: isWeb ? theme.spacing.lg : theme.spacing.sm,
      width: isWeb ? 360 : undefined,
      maxWidth: isWeb ? '100%' : undefined,
      // Fixed height so every toast renders as the same box regardless of
      // content length (header line + 2 message lines + padding). Single-line
      // content is vertically centered by `alignItems`.
      height: 88,
      zIndex: 9999,
      elevation: 6,
      borderRadius: theme.radius.control,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      shadowColor: theme.shadow.shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 10,
    },
    textWrap: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    header: {
      fontFamily: theme.fonts.bold,
      fontSize: theme.typography.size.md,
      lineHeight: 21,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    message: {
      fontFamily: theme.fonts.regular,
      fontSize: theme.typography.size.sm,
      lineHeight: 19,
      flexShrink: 1,
    },
  });
}
