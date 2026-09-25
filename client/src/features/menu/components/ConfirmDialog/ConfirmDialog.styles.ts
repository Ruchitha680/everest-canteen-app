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
      gap: spacing.md,
      paddingBottom: spacing.md,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xl,
    },
    iconCircle: {
      width: spacing.xxl + spacing.lg,
      height: spacing.xxl + spacing.lg,
      borderRadius: (spacing.xxl + spacing.lg) / 2,
      backgroundColor: colors.lightDelete,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    textBlock: {
      flex: 1,
      gap: spacing.xs,
      minWidth: 0,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md + 2,
      color: colors.heading,
      textAlign: 'left',
    },
    body: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.size.sm + 6,
      color: colors.textSecondary,
      textAlign: 'left',
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.sm,
      alignSelf: 'stretch',
      marginTop: spacing.xs,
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
