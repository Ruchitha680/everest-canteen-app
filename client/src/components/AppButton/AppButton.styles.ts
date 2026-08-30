import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: theme.colors.textOnAccent,
    },
    labelDestructive: {
      color: theme.colors.delete,
    },
    labelDisabled: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: theme.colors.textSecondary,
    },
  });
