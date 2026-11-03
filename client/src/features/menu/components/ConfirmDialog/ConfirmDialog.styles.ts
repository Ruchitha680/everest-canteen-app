import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    content: {
      alignItems: 'center',
      gap: spacing.xs,
      paddingBottom: 0,
    },
    iconCircle: {
      width: spacing.xl + spacing.md,
      height: spacing.xl + spacing.md,
      borderRadius: (spacing.xl + spacing.md) / 2,
      backgroundColor: colors.lightDelete,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 0,
    },
    title: {
      ...typography.textStyles.modalHeading,
      textAlign: 'center',
    },
    body: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.textSecondary,
      textAlign: 'center',
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.s,
      alignSelf: 'stretch',
      justifyContent: 'center',
      marginTop: spacing.xs,
    },
    button: {
      flex: 1,
      maxWidth: 130,
      borderRadius: radius.statusPill,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButton: {
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    deleteButton: {
      backgroundColor: colors.lightDelete,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
    },
    resolveButton: {
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    infoButton: {
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    cancelLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    deleteLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xs,
      color: colors.delete,
    },
    resolveLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xs,
      color: colors.accent,
    },
    infoLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xs,
      color: colors.accent,
    },
    confirmButtonDisabled: {
      opacity: 0.6,
    },
    serviceContent: {
      gap: spacing.sm,
    },
    serviceIconCircle: {
      width: spacing.xl * 2,
      height: spacing.xl * 2,
      borderRadius: spacing.xl,
      backgroundColor: 'transparent',
      borderWidth: 1,
      marginBottom: spacing.xs,
    },
    serviceTitle: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.lg,
      lineHeight: typography.lineHeight[20],
      color: colors.heading,
      textAlign: 'center',
    },
    serviceActions: {
      gap: spacing.md,
      marginTop: spacing.md,
    },
    serviceButton: {
      flex: 1,
      minWidth: 0,
      height: spacing.xl * 2,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    serviceCancelButton: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.border,
    },
    openButton: {
      backgroundColor: colors.accent,
    },
    pauseButton: {
      backgroundColor: colors.delete,
    },
    serviceButtonLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
    },
    serviceCancelLabel: {
      color: colors.textSecondary,
    },
    serviceConfirmLabel: {
      color: colors.dialogButtonText,
    },
  });
