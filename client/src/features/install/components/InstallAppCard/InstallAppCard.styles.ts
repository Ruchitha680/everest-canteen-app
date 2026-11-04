import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { colors, spacing, typography } = theme;

  return StyleSheet.create({
    sectionTitle: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
      marginBottom: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    iconBadge: {
      width: 40,
      height: 40,
      borderRadius: theme.radius.control,
      backgroundColor: colors.actionBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    textColumn: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    description: {
      marginTop: spacing.xs,
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    actionWrap: {
      alignSelf: 'flex-end',
      marginTop: spacing.md,
    },
    actionWrapNarrow: {
      alignSelf: 'stretch',
    },
    installButton: {
      minHeight: 40,
      paddingHorizontal: spacing.lg,
      borderRadius: theme.radius.button,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    installButtonNarrow: {
      alignSelf: 'stretch',
    },
    installButtonBusy: {
      opacity: 0.7,
    },
    installLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.heading,
    },
  });
}
