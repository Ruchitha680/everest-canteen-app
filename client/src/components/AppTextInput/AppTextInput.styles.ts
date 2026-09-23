import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    label: {
      fontFamily: theme.typography.family.medium,
      fontSize: theme.typography.size.sm,
      color: theme.colors.heading,
      marginBottom: spacing.s,
    },
    input: {
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: 16,
      backgroundColor: theme.colors.card,
      color: theme.colors.text,
      paddingHorizontal: 10,
      paddingVertical: 12,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
    },
    inputError: {
      borderColor: theme.colors.error,
    },
    inputFocused: {
      borderColor: theme.colors.focus,
    },
    error: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: theme.colors.error,
      marginTop: spacing.s,
    },
  });
