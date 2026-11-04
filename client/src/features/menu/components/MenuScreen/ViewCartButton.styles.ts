import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { VIEW_CART_BAR_HEIGHT, viewCartBarBottom } from './viewCartBarLayout';

interface ViewCartButtonStyleParams {
  compact: boolean;
  bottomInset?: number;
}

export const STACK_THUMB = 18;
export const STACK_OFFSET = 7;

export const createStyles = (
  { colors, spacing, typography, radius, shadow }: Theme,
  { compact, bottomInset = 0 }: ViewCartButtonStyleParams,
) =>
  StyleSheet.create({
    cartButton: {
      position: 'absolute',
      alignSelf: 'center',
      height: VIEW_CART_BAR_HEIGHT,
      justifyContent: 'center',
      bottom: viewCartBarBottom(compact, bottomInset),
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textOnAccent,
    },
    stack: {
      height: STACK_THUMB,
      marginLeft: spacing.xs,
    },
    stackThumb: {
      position: 'absolute',
      top: 0,
      width: STACK_THUMB,
      height: STACK_THUMB,
      borderRadius: 6,
      overflow: 'hidden',
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.card,
    },
    moreChip: {
      width: STACK_THUMB,
      height: STACK_THUMB,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.card,
    },
    moreChipText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xs,
      color: colors.textOnAccent,
    },
  });
