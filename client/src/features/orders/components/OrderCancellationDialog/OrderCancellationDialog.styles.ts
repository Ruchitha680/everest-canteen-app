import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, spacing, radius, typography }: Theme) =>
  StyleSheet.create({
    content: { gap: spacing.md, paddingBottom: 0 },
    title: { ...typography.textStyles.dialogTitle, color: colors.text },
    body: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[24],
      color: colors.textSecondary,
    },
    reasons: { gap: spacing.sm },
    reason: {
      minHeight: 64,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.card,
      backgroundColor: colors.card,
    },
    reasonSelected: {
      borderColor: colors.text,
      backgroundColor: colors.actionBg,
    },
    reasonLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.text,
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    button: {
      flex: 1,
      minWidth: 0,
      minHeight: 64,
      borderRadius: radius.card,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    keepButton: {
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    confirmButton: {
      backgroundColor: colors.delete,
      borderWidth: 1,
      borderColor: colors.delete,
    },
    confirmDisabled: { opacity: 0.45 },
    buttonLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    confirmLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.dialogButtonText,
      textAlign: 'center',
    },
  });
