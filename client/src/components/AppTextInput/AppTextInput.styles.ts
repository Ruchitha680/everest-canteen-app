import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';
import { spacing } from '../../theme/spacing';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    label: {
      fontFamily: theme.typography.family.medium,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.heading,
      marginBottom: spacing.s,
    },
    input: {
      borderWidth: 1,
      borderColor: theme.colors.inputBorder,
      borderRadius: theme.radius.control,
      backgroundColor: theme.colors.inputBg,
      color: theme.colors.text,
      paddingHorizontal: 10,
      paddingVertical: 12,
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size.md,
      lineHeight: theme.typography.lineHeight[16],
    },
    inputError: {
      borderColor: theme.colors.error,
    },
    inputFocused: {
      borderColor: theme.colors.focus,
    },
    error: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.lineHeight[14],
      color: theme.colors.error,
      marginTop: spacing.s,
    },
  });
