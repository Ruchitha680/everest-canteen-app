import { StyleSheet } from 'react-native';
import type { Palette } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

export const createStyles = (palette: Palette) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    label: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: palette.textSecondary,
      marginBottom: spacing.s,
    },
    input: {
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: spacing.s,
      backgroundColor: palette.surface,
      color: palette.textOnSurface,
      paddingHorizontal: spacing.m,
      paddingVertical: spacing.m,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
    },
    inputError: {
      borderColor: palette.danger,
    },
    inputFocused: {
      borderColor: palette.focus,
    },
    error: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: palette.danger,
      marginTop: spacing.s,
    },
  });
