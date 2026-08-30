import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: {
      position: 'absolute',
      top: theme.spacing.lg,
      left: theme.spacing.md,
      right: theme.spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radius.field,
      backgroundColor: theme.colors.lightDelete,
      borderLeftWidth: 3,
      borderLeftColor: theme.colors.delete,
      borderWidth: 1,
      borderColor: theme.colors.deleteBorder,
      shadowColor: theme.shadow.shadowColor,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 4,
      zIndex: 9999,
      opacity: 0,
      transform: [{ translateY: -10 }],
    },
    containerVisible: {
      opacity: 1,
      transform: [{ translateY: 0 }],
    },
    iconCircle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.delete,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    message: {
      flex: 1,
      fontFamily: theme.typography.family.medium,
      fontSize: theme.typography.size.sm,
      color: theme.colors.delete,
      lineHeight: theme.typography.size.sm + 5,
    },
    dismissButton: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.deleteBorder,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
  });
}
