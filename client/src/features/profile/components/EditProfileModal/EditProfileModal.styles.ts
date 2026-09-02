import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { colors, fonts, spacing, typography } = theme;

  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: colors.overlay,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.l,
    },
    center: {
      flex: 1,
      width: '100%',
      maxWidth: 420,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheet: {
      width: '100%',
      maxHeight: '100%',
      maxWidth: 420,
      backgroundColor: colors.card,
      borderRadius: 16,
    },
    sheetContent: {
      padding: spacing.l,
      gap: spacing.md,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
      textAlign: 'center',
    },
    fieldGroup: {
      gap: spacing.xs,
    },
    fieldLabel: {
      color: colors.textSecondary,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.m,
      paddingVertical: spacing.s,
      color: colors.text,
      fontSize: typography.size.md,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    inputFlex: {
      flex: 1,
    },
    disabledInput: {
      backgroundColor: colors.actionBg,
      color: colors.textSecondary,
    },
    fieldErrorText: {
      color: colors.error,
    },
    infoText: {
      color: colors.textSecondary,
      textAlign: 'center',
    },
    errorText: {
      color: colors.error,
      textAlign: 'center',
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: spacing.xs,
    },
  });
}
