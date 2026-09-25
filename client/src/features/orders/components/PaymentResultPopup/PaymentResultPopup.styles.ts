import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';
import type { PaymentPopupVariant } from '../../types';

const CARD_MAX_WIDTH = 340;

function accentColors(theme: Theme, variant: PaymentPopupVariant) {
  if (variant === 'success') {
    return {
      tile: theme.colors.lightGreen,
      tileBorder: theme.colors.green,
    };
  }
  return {
    tile: theme.colors.lightDelete,
    tileBorder: theme.colors.deleteBorder,
  };
}

export function createStyles(
  theme: Theme,
  variant: PaymentPopupVariant,
  responsive: Responsive,
) {
  const { tile, tileBorder } = accentColors(theme, variant);
  const iconSize = responsive.scale(56);
  const verticalPadding = responsive.isCompact
    ? responsive.scale(24)
    : theme.spacing.xl;
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    square: {
      width: responsive.isCompact ? '90%' : CARD_MAX_WIDTH,
      maxWidth: CARD_MAX_WIDTH,
      backgroundColor: theme.colors.card,
      borderRadius: theme.radius.card,
      borderWidth: 1,
      borderColor: theme.colors.border,
      ...theme.shadow,
      elevation: 10,
      shadowOpacity: 0.16,
      shadowRadius: 18,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: responsive.scale(16),
      paddingVertical: verticalPadding,
      paddingHorizontal: responsive.isCompact
        ? responsive.scale(14)
        : theme.spacing.lg,
      paddingRight: responsive.scale(50),
      opacity: 0,
      transform: [{ scale: 0.92 }],
    },
    squareVisible: {
      opacity: 1,
      transform: [{ scale: 1 }],
    },
    iconCircle: {
      width: iconSize,
      height: iconSize,
      borderRadius: iconSize / 2,
      backgroundColor: tile,
      borderWidth: 1,
      borderColor: tileBorder,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    content: {
      flex: 1,
      gap: responsive.isCompact ? responsive.scale(4) : theme.spacing.xs,
      minWidth: 0,
    },
    title: {
      fontFamily: theme.fonts.bold,
      fontSize: theme.typography.size.md + 2,
      color: theme.colors.heading,
      textAlign: 'left',
      flexShrink: 1,
    },
    message: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.size.sm + 6,
      color: theme.colors.textSecondary,
      textAlign: 'left',
      flexShrink: 1,
    },
    dismissButton: {
      position: 'absolute',
      top: theme.spacing.md,
      right: theme.spacing.md,
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.lightDelete,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
