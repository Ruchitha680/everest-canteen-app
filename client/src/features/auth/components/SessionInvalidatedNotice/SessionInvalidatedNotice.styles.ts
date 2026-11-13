import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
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
      fontFamily: typography.family.display,
      fontSize: typography.size[20],
      lineHeight: typography.lineHeight[20],
      color: colors.text,
      textAlign: 'center',
      marginBottom: spacing.sm,
    },
    message: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: spacing.xl,
      lineHeight: typography.lineHeight[16],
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.onPrimary,
    },
  });
