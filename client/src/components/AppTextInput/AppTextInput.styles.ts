import { StyleSheet } from 'react-native';
import type { Palette } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

export const createStyles = (palette: Palette) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    label: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: palette.textPrimary,
      marginBottom: spacing.s,
    },
    input: {
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: radius.m,
      backgroundColor: palette.surface,
      color: palette.textOnSurface,
      paddingHorizontal: 10,
      paddingVertical: 12,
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
