import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  fonts,
  palette,
  radius,
  spacing,
  typography,
}: Theme) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
    },
    container: {
      width: '85%',
      maxWidth: 360,
      backgroundColor: colors.card,
      borderRadius: radius.card,
      padding: spacing.xl,
      alignItems: 'center',
    },
    icon: {
      fontSize: typography.iconSize.xl,
      marginBottom: spacing.md,
    },
    title: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.lg,
      color: colors.text,
      textAlign: 'center',
      marginBottom: spacing.sm,
    },
    message: {
      fontFamily: fonts.regular,
      fontSize: typography.size.md,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: spacing.xl,
      lineHeight: 22,
    },
    dismissButton: {
      width: '100%',
      height: 56,
      borderRadius: radius.field,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dismissButtonPressed: {
      opacity: 0.8,
    },
    dismissButtonText: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.md,
      color: palette.white,
    },
  });
