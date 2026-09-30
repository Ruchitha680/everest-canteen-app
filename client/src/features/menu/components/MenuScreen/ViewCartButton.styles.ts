import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface ViewCartButtonStyleParams {
  compact: boolean;
  bottomInset?: number;
}

export const createStyles = (
  { colors, spacing, typography, fonts, radius, shadow }: Theme,
  { compact, bottomInset = 0 }: ViewCartButtonStyleParams,
) =>
  StyleSheet.create({
    cartButton: {
      position: 'absolute',
      alignSelf: 'center',
      bottom: compact ? bottomInset + 45 : spacing.xxl - 12,
      borderRadius: radius.button,
      backgroundColor: colors.accent,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
      elevation: 6,
    },
    cartButtonIcon: {
      color: colors.textOnAccent,
    },
    cartButtonLabel: {
      fontFamily: fonts.extrabold,
      fontSize: typography.size.sm,
      color: colors.textOnAccent,
    },
  });
