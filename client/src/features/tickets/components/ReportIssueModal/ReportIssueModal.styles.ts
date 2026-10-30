import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography }: Theme,
  sheetMaxHeight: number,
) =>
  StyleSheet.create({
    sheet: {
      maxHeight: sheetMaxHeight,
      gap: spacing.md,
      paddingBottom: spacing.md,
      overflow: 'hidden',
      flexShrink: 0.5,
    },
    scroll: {
      flexGrow: 1,
      flexShrink: 1,
    },
    sheetContent: {
      gap: spacing.xs,
    },
    field: {
      marginBottom: 0,
    },
    fieldBlock: {
      gap: spacing.xs,
    },
    label: {
      ...typography.textStyles.fieldLabel,
    },
    inputLabel: {
      ...typography.textStyles.fieldLabel,
      marginBottom: spacing.xs,
    },
    title: {
      ...typography.textStyles.modalHeading,
      marginBottom: 0,
      flexShrink: 0,
    },
    errorText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.error,
    },
    actionsRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
      flexShrink: 0,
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    primaryLabel: {
      color: colors.textOnAccent,
    },
  });

export type ReportIssueStyles = ReturnType<typeof createStyles>;
