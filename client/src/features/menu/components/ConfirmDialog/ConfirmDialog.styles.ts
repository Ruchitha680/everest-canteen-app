import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  fonts,
  shadow,
}: Theme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    dialog: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.card,
      borderRadius: radius.card,
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.sm,
      ...shadow,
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
    deleteButton: {
      backgroundColor: colors.delete,
    },
    cancelLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    deleteLabel: {
      fontFamily: fonts.bold,
      fontSize: typography.size.sm,
      color: colors.card,
    },
  });
