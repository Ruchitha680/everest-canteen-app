import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, spacing, radius, typography }: Theme) =>
  StyleSheet.create({
    content: { gap: spacing.sm, paddingBottom: 0 },
    title: { ...typography.textStyles.dialogTitle, color: colors.text },
    body: {
      ...typography.textStyles.bodyS,
      fontSize: typography.size[14],
      lineHeight: typography.lineHeight[14],
      letterSpacing: typography.letterSpacing.tight,
      color: colors.textSecondary,
    },
    reasons: { gap: spacing.sm },
    reason: {
      minHeight: 56,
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
      marginTop: spacing.md,
    },
    button: {
      flex: 1,
      minWidth: 0,
      minHeight: 44,
      borderRadius: radius.control,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    keepButton: {
      borderWidth: 1,
      borderColor: colors.text,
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
      color: colors.onPrimary,
      textAlign: 'center',
    },
  });
