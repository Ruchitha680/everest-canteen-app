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
      borderRadius: responsive.scale(18),
      ...theme.shadow,
      elevation: 10,
      shadowOpacity: 0.22,
      shadowRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      gap: responsive.scale(8),
      paddingVertical: responsive.scale(24),
      paddingHorizontal: responsive.scale(20),
      opacity: 0,
      transform: [{ scale: 0.92 }],
    },
    squareVisible: {
      opacity: 1,
      transform: [{ scale: 1 }],
    },
    iconCircle: {
      width: responsive.scale(variant === 'success' ? 52 : 36),
      height: responsive.scale(variant === 'success' ? 52 : 36),
      borderRadius: responsive.scale(variant === 'success' ? 26 : 18),
      backgroundColor: isSuccess ? theme.colors.lightGreen : 'transparent',
      borderWidth: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontFamily: 'serif',
      fontSize: responsive.scale(20),
      fontWeight: '700',
      lineHeight: responsive.scale(26),
      color: theme.colors.heading,
      textAlign: 'center',
      marginTop: responsive.scale(4),
    },
    message: {
      fontFamily: theme.typography.family.medium,
      fontSize: responsive.scale(13),
      lineHeight: responsive.scale(18),
      color: theme.colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: theme.spacing.xs,
    },
    amountRow: {
      width: '100%',
      minHeight: responsive.scale(46),
      marginTop: responsive.scale(10),
      paddingHorizontal: responsive.scale(14),
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: responsive.scale(12),
      backgroundColor: amountRowBackground,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    amountLabel: {
      fontFamily: theme.typography.family.regular,
      fontSize: responsive.scale(12),
      color: theme.colors.textSecondary,
    },
    amountValue: {
      fontFamily: 'serif',
      fontSize: responsive.scale(16),
      fontWeight: '700',
      color: theme.colors.heading,
    },
    actions: {
      width: '96%',
      alignSelf: 'center',
      flexDirection: 'row',
      gap: responsive.scale(8),
      marginTop: responsive.scale(6),
    },
    secondaryButton: {
      flex: 1,
      minHeight: responsive.scale(46),
      paddingHorizontal: responsive.scale(8),
      borderWidth: 1,
      borderColor: theme.colors.textSecondary,
      borderRadius: responsive.scale(10),
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryButtonText: {
      fontFamily: theme.typography.family.bold,
      fontSize: responsive.scale(12),
      fontWeight: '700',
      color: theme.colors.heading,
      textAlign: 'center',
    },
    primaryButton: {
      flex: 1,
      minHeight: responsive.scale(46),
      paddingHorizontal: responsive.scale(8),
      borderRadius: responsive.scale(10),
      backgroundColor: theme.colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryButtonText: {
      fontFamily: theme.typography.family.bold,
      fontSize: responsive.scale(12),
      fontWeight: '700',
      color: theme.colors.onPrimary,
      textAlign: 'center',
    },
  });
}
