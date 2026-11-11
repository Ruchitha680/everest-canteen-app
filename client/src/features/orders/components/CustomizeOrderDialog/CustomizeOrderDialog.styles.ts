import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius, spacing, typography }: Theme) =>
  StyleSheet.create({
    content: {
      alignSelf: 'stretch',
      minWidth: 0,
      gap: spacing.sm,
      paddingBottom: 0,
    },
    title: {
      ...typography.wrap,
      fontFamily: typography.family.display,
      fontSize: typography.size[20],
      lineHeight: typography.lineHeight[20],
      color: colors.heading,
    },
    disclaimer: {
      ...typography.wrap,
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      lineHeight: typography.lineHeight[12],
      color: colors.textSecondary,
      marginTop: spacing.xs,
      marginBottom: spacing.md,
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.sm,
      alignSelf: 'stretch',

      marginTop: spacing.xs,
    },
    button: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.field,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButton: {
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    saveButton: {
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accent,
    },
    cancelLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    saveLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xs,
      color: colors.accent,
    },
  });
