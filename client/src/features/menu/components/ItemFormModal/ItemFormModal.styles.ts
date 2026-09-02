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
      gap: spacing.md,
      paddingBottom: spacing.md,
    },
    scroll: {
      flexShrink: 1,
    },
    sheetContent: {
      gap: spacing.xs + 2,
    },
    fieldBlock: {
      gap: spacing.xs,
    },
    label: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.heading,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
      marginBottom: spacing.sm,
    },
    fieldRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    halfField: {
      flex: 1,
      gap: spacing.xs,
    },
    stepperSlot: {
      flexDirection: 'row',
    },
    multiline: {
      minHeight: typography.size.lg * 4,
      textAlignVertical: 'top',
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.field,
      paddingVertical: spacing.md - 2,
      paddingHorizontal: spacing.lg,
      fontFamily: fonts.regular,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    inputError: {
      borderColor: colors.error,
    },
    errorText: {
      fontFamily: fonts.medium,
      fontSize: typography.size.xs,
      color: colors.error,
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
    },
    button: {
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
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
  });
