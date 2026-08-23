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
    sheet: {
      minHeight: 340,
      justifyContent: 'space-between',
      gap: spacing.md,
      paddingBottom: spacing.md,
    },
    sheetScroll: {
      flexGrow: 0,
    },
    sheetContent: {
      gap: spacing.sm + 2,
    },
    fieldBlock: {
      gap: spacing.xs,
    },
    label: {
      fontFamily: fonts.nunitoMedium,
      fontSize: typography.size.sm,
      color: colors.heading,
    },
    title: {
      fontFamily: fonts.nunitoBold,
      fontSize: typography.size.lg,
      color: colors.heading,
      marginBottom: spacing.xs,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.field,
      paddingVertical: spacing.md - 2,
      paddingHorizontal: spacing.lg,
      fontFamily: fonts.nunitoRegular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    inputError: {
      borderColor: colors.error,
    },
    errorText: {
      fontFamily: fonts.nunitoMedium,
      fontSize: typography.size.xs,
      color: colors.error,
    },
    selectTrigger: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.field,
      paddingVertical: spacing.md - 2,
      paddingHorizontal: spacing.lg,
    },
    selectOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.field,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.lg,
    },
    selectValue: {
      flex: 1,
      fontFamily: fonts.nunitoRegular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    selectValueSelected: {
      fontFamily: fonts.nunitoSemibold,
      color: colors.accent,
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    button: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.statusPill,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    primaryButtonDisabled: {
      backgroundColor: colors.disabledSurface,
      borderColor: colors.disabledSurface,
    },
    buttonLabel: {
      fontFamily: fonts.nunitoSemibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
  });
