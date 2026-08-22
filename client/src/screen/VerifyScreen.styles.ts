import { StyleSheet } from 'react-native';
import type { Palette } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

export const createStyles = (palette: Palette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.background,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.m,
    },
    card: {
      width: '35%',
      backgroundColor: palette.surface,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: spacing.m,
      padding: spacing.m,
    },
    title: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      color: palette.textOnSurface,
      textAlign: 'center',
      marginBottom: spacing.m,
    },
    errorBanner: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: palette.danger,
      marginTop: spacing.m,
    },
    buttonContainer: {
      marginTop: spacing.m,
    },
    hints: {
      marginTop: spacing.m,
    },
    hint: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: 20,
      color: palette.placeholder,
      textAlign: 'center',
      marginTop: spacing.s,
    },
  });
