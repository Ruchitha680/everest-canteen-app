import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import { spacing } from '../../theme/spacing';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    button: {
      backgroundColor: theme.colors.accent,
      borderRadius: 16,
      paddingVertical: 12,
      paddingHorizontal: spacing.m,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.s,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    buttonDestructiveSoft: {
      backgroundColor: theme.colors.lightDelete,
      borderWidth: 0,
    },
    buttonDestructiveOutline: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: theme.colors.deleteBorder,
    },
    label: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.textOnAccent,
    },
    labelDestructive: {
      color: theme.colors.delete,
    },
    labelDisabled: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.textSecondary,
    },
  });
