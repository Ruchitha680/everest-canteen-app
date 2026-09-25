import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  fonts,
}: Theme) =>
  StyleSheet.create({
    content: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingBottom: spacing.md,
    },
    iconCircle: {
      width: spacing.xxl + spacing.lg,
      height: spacing.xxl + spacing.lg,
      borderRadius: (spacing.xxl + spacing.lg) / 2,
      backgroundColor: colors.lightDelete,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md + 2,
      color: colors.heading,
      textAlign: 'center',
    },
    body: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.size.sm + 6,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.sm,
      alignSelf: 'stretch',
      marginTop: spacing.sm + 2,
    },
    button: {
      flex: 1,
      borderRadius: radius.statusPill,
      paddingVertical: spacing.md + 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButton: {
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    // Same treatment as the menu card's Delete pill: soft red surface,
    // red border and red text.
    deleteButton: {
      backgroundColor: colors.lightDelete,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
    },
    // Resolve variant: brand accent surface, accent border and accent text.
    resolveButton: {
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    // Info variant: same brand accent treatment as resolve.
    infoButton: {
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    cancelLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    deleteLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.delete,
    },
    resolveLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.accent,
    },
    infoLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.accent,
    },
    confirmButtonDisabled: {
      opacity: 0.6,
    },
  });
