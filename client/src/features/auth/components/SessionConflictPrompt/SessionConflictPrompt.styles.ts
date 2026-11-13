import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
    },
    container: {
      width: '90%',
      maxWidth: 400,
      backgroundColor: colors.card,
      borderRadius: radius.card,
      padding: spacing.xl,
      alignItems: 'center',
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
    buttonContainer: {
      width: '100%',
      gap: spacing.sm,
    },
    button: {
      height: 56,
      borderRadius: radius.field,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryButton: {
      backgroundColor: colors.accent,
    },
    primaryButtonText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.onPrimary,
    },
    secondaryButton: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    secondaryButtonText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.text,
    },
    buttonPressed: {
      opacity: 0.8,
    },
    loadingContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.l,
    },
    loadingText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.textSecondary,
    },
    errorContainer: {
      marginTop: spacing.md,
      padding: spacing.sm,
      backgroundColor: colors.lightDelete,
      borderRadius: radius.field,
      width: '100%',
    },
    errorText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.delete,
      textAlign: 'center',
    },
  });
