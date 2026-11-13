import { StyleSheet } from 'react-native';

import { createStyles as createPaymentResultStyles } from '../../../orders/components/PaymentResultPopup/PaymentResultPopup.styles';
import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';

export const createStyles = (
  theme: Theme,
  sheetMaxHeight: number,
  responsive: Responsive,
) => {
  const { colors, radius, spacing, typography } = theme;
  const actionStyles = createPaymentResultStyles(theme, 'error', responsive);
  return StyleSheet.create({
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
      borderColor: colors.cancelInk,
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
      color: colors.textOnAccent,
      fontFamily: typography.family.bold,
    },
    label: {
      ...typography.textStyles.fieldLabel,
      fontFamily: typography.family.bold,
      color: colors.heading,
    },
    inputLabel: {
      ...typography.textStyles.fieldLabel,
      fontFamily: typography.family.bold,
      color: colors.heading,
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
    actionsRow: actionStyles.actions,
    secondaryButton: actionStyles.secondaryButton,
    secondaryButtonText: actionStyles.secondaryButtonText,
    primaryButton: actionStyles.primaryButton,
    primaryButtonDisabled: {
      backgroundColor: colors.disabledSurface,
      borderColor: colors.disabledSurface,
    },
    primaryButtonText: actionStyles.primaryButtonText,
  });
};

export type ReportIssueStyles = ReturnType<typeof createStyles>;
