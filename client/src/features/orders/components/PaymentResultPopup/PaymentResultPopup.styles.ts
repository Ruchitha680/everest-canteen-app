import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';
import type { PaymentPopupVariant } from '../../types';

const CARD_MAX_WIDTH = 340;

export function createStyles(
  theme: Theme,
  variant: PaymentPopupVariant,
  responsive: Responsive,
) {
  const isSuccess = variant === 'success';
  const amountRowBackground =
    theme.colors.card === theme.palette.white
      ? theme.colors.totalCream
      : theme.colors.actionBg;
  const iconCircleSize = isSuccess
    ? theme.spacing.xxl + theme.spacing.lg
    : responsive.scale(36);
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: theme.colors.overlay,
      alignItems: 'center',
      justifyContent: 'center',
    },
    square: {
      width: '88%',
      maxWidth: CARD_MAX_WIDTH,
      backgroundColor: theme.colors.card,
      borderRadius: isSuccess ? theme.radius.card : responsive.scale(18),
      ...theme.shadow,
      elevation: 10,
      shadowOpacity: 0.22,
      shadowRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      gap: isSuccess ? theme.spacing.sm : responsive.scale(8),
      paddingVertical: isSuccess ? theme.spacing.xl : responsive.scale(24),
      paddingHorizontal: isSuccess ? theme.spacing.xl : responsive.scale(20),
      opacity: 0,
      transform: [{ scale: 0.92 }],
    },
    squareVisible: {
      opacity: 1,
      transform: [{ scale: 1 }],
    },
    iconCircle: {
      width: iconCircleSize,
      height: iconCircleSize,
      borderRadius: iconCircleSize / 2,
      backgroundColor: isSuccess ? theme.colors.lightGreen : 'transparent',
      borderWidth: 0,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: isSuccess ? theme.spacing.xs : 0,
    },
    title: {
      fontFamily: isSuccess
        ? theme.typography.family.bold
        : theme.typography.family.display,
      fontSize: isSuccess ? theme.typography.size.md : responsive.scale(20),
      lineHeight: isSuccess
        ? theme.typography.lineHeightFor(theme.typography.size.md)
        : responsive.scale(26),
      color: theme.colors.heading,
      textAlign: 'center',
      marginTop: isSuccess ? 0 : responsive.scale(4),
    },
    message: {
      ...theme.typography.wrap,
      fontFamily: isSuccess
        ? theme.typography.family.regular
        : theme.typography.family.medium,
      fontSize: isSuccess ? theme.typography.size.sm : responsive.scale(13),
      lineHeight: isSuccess
        ? theme.typography.lineHeight[14]
        : responsive.scale(18),
      color: theme.colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: isSuccess ? 0 : theme.spacing.xs,
    },
    amountRow: {
      width: '100%',
      minHeight: responsive.scale(46),
      marginTop: isSuccess ? theme.spacing.xs : responsive.scale(10),
      paddingHorizontal: responsive.scale(14),
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radius.control,
      backgroundColor: amountRowBackground,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    amountLabel: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size.sm,
      color: theme.colors.textSecondary,
    },
    amountValue: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.md,
      color: theme.colors.heading,
    },
    actions: {
      width: '100%',
      alignSelf: 'stretch',
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginTop: isSuccess ? theme.spacing.sm + 2 : responsive.scale(6),
    },
    secondaryButton: {
      flex: 1,
      minHeight: responsive.scale(46),
      paddingHorizontal: theme.spacing.md,
      paddingVertical: isSuccess ? theme.spacing.md + 2 : undefined,
      borderWidth: 1,
      borderColor: isSuccess
        ? theme.colors.border
        : theme.colors.textSecondary,
      borderRadius: isSuccess
        ? theme.radius.statusPill
        : responsive.scale(10),
      backgroundColor: isSuccess ? theme.colors.actionBg : 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryButtonText: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.sm,
      color: isSuccess ? theme.colors.textSecondary : theme.colors.heading,
      textAlign: 'center',
    },
    primaryButton: {
      flex: 1,
      minHeight: responsive.scale(46),
      paddingHorizontal: theme.spacing.md,
      paddingVertical: isSuccess ? theme.spacing.md + 2 : undefined,
      borderRadius: isSuccess
        ? theme.radius.statusPill
        : responsive.scale(10),
      backgroundColor: theme.colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryButtonText: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.sm,
      color: theme.colors.onPrimary,
      textAlign: 'center',
    },
  });
}
