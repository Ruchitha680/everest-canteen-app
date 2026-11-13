import { StyleSheet } from 'react-native';

import { createStyles as createActionStyles } from '../../../orders/components/PaymentResultPopup/PaymentResultPopup.styles';
import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';

export const createStyles = (theme: Theme, responsive: Responsive) => {
  const { colors, spacing, typography } = theme;
  const actionStyles = createActionStyles(theme, 'error', responsive);
  return StyleSheet.create({
    content: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingBottom: spacing.md,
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
      ...typography.textStyles.modalHeading,
      textAlign: 'center',
    },
    message: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.textSecondary,
      textAlign: 'center',
    },
    actions: {
      ...actionStyles.actions,
      width: '100%',
      alignSelf: 'stretch',
      marginTop: spacing.sm + 2,
    },
    button: {
      flex: 1,
      alignSelf: 'stretch',
    },
    cancelButton: {
      ...actionStyles.secondaryButton,
      backgroundColor: colors.actionBg,
      borderColor: colors.border,
    },
    confirmButton: {
      ...actionStyles.primaryButton,
      backgroundColor: colors.profileSolid,
    },
    cancelLabel: {
      ...actionStyles.secondaryButtonText,
      color: colors.textSecondary,
    },
    confirmLabel: {
      ...actionStyles.primaryButtonText,
      color: colors.profileSolidOn,
    },
  });
};
