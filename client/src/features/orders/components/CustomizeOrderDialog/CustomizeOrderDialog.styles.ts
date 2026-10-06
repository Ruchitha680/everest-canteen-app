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
      alignSelf: 'stretch',
      gap: spacing.sm,
      paddingBottom: 0,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md,
      color: colors.heading,
      textAlign: 'center',
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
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
