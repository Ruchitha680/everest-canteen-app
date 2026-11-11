import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography }: Theme,
  sheetMaxHeight: number,
) =>
  StyleSheet.create({
    sheet: {
      maxHeight: sheetMaxHeight,
      gap: spacing.lg,
      paddingBottom: spacing.lg,
      overflow: 'hidden',
      flexShrink: 0.5,
    },
    scroll: {
      flexGrow: 1,
      flexShrink: 1,
    },
    sheetContent: {
      gap: spacing.md,
      paddingBottom: spacing.xs,
    },
    field: {
      marginBottom: 0,
    },
    fieldBlock: {
      gap: spacing.sm,
    },
    categoryOptions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    categoryOption: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radius.statusPill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.actionBg,
    },
    categoryOptionSelected: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    categoryOptionLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    categoryOptionLabelSelected: {
      color: colors.heading,
      fontFamily: typography.family.bold,
    },
    label: {
      ...typography.textStyles.fieldLabel,
      fontFamily: typography.family.bold,
      color: '#000',
    },
    inputLabel: {
      ...typography.textStyles.fieldLabel,
      fontFamily: typography.family.bold,
      color: '#000',
      marginBottom: spacing.xs,
    },
    title: {
      ...typography.textStyles.modalHeading,
      marginBottom: 0,
      flexShrink: 0,
    },
    subtitle: {
      ...typography.wrap,
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.muted,
      marginTop: -spacing.md,
    },
    errorText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.error,
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.sm,
      flexShrink: 0,
    },
    button: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.button,
      minHeight: 48,
      paddingVertical: spacing.md,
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
  });

export type ReportIssueStyles = ReturnType<typeof createStyles>;
