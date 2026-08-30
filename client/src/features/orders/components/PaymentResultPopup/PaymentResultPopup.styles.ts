import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import type { Responsive } from '../../../../utils/responsive';
import type { PaymentPopupVariant } from '../../types';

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
  const iconSize = responsive.scale(52);
  return StyleSheet.create({
    overlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
    },
    square: {
      width: responsive.isCompact ? '58%' : 264,
      maxWidth: 264,
      aspectRatio: 1,
      backgroundColor: theme.colors.card,
      borderRadius: theme.radius.control,
      borderWidth: 1,
      borderColor: theme.colors.border,
      ...theme.shadow,
      elevation: 10,
      shadowOpacity: 0.16,
      shadowRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      gap: responsive.isCompact ? responsive.scale(6) : theme.spacing.sm,
      paddingVertical: responsive.isCompact
        ? responsive.scale(12)
        : theme.spacing.lg,
      paddingHorizontal: responsive.isCompact
        ? responsive.scale(12)
        : theme.spacing.lg,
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
    },
    title: {
      fontFamily: theme.fonts.bold,
      fontSize: theme.typography.size.md,
      color: theme.colors.heading,
      textAlign: 'center',
      marginTop: theme.spacing.sm,
    },
    message: {
      fontFamily: theme.typography.family.regular,
      fontSize: theme.typography.size.sm,
      lineHeight: theme.typography.size.sm + 6,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: theme.spacing.sm,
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
