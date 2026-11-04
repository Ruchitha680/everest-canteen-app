import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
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
      ...typography.textStyles.modalHeading,
      textAlign: 'center',
    },
    message: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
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
      alignSelf: 'stretch',
      flexDirection: 'row',
      gap: spacing.s,
      borderRadius: radius.statusPill,
      paddingVertical: spacing.md + 2,
      paddingHorizontal: spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButton: {
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    confirmButton: {
      backgroundColor: colors.profileSolid,
    },
    cancelLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    confirmLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.profileSolidOn,
    },
  });
