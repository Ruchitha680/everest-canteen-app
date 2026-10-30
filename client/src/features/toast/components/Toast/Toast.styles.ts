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
      background: theme.colors.accent,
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
      fontFamily: theme.typography.family.bold,
      fontSize: theme.typography.size.md,
      lineHeight: theme.typography.lineHeight[16],
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    message: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      flexShrink: 1,
    },
  });
}
