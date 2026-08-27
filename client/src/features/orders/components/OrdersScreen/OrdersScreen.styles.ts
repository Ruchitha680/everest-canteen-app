import {
  Platform,
  StyleSheet,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, radius, spacing, typography, fonts }: Theme,
  isCompact = false,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.pageBg,
    },
    body: {
      flex: 1,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl + 4,
    },
    bottomBar: {
      marginTop: 'auto',
    },

    emptyScreen: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bigCard: {
      backgroundColor: colors.card,
      borderRadius: s(30),
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      overflow: 'hidden',
    },
    emptyCard: {
      flexGrow: 0,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xxl * 2,
      gap: spacing.md,
    },
    emptyText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.muted,
    },

    heading: {
      fontFamily: fonts.extrabold,
      fontSize: isCompact ? typography.size.lg : typography.size.xl,
      color: colors.heading,
      marginBottom: spacing.lg,
    },
    sectionHeading: {
      marginTop: spacing.xxl + 11,
    },
    list: {
      flex: 1,
    },
    lineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md + 8,
      gap: spacing.md,
    },
    lineDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.cardBorderWarm,
    },
    imageBox: {
      width: s(70),
      height: s(70),
      borderRadius: s(17),
      overflow: 'hidden',
      backgroundColor: colors.actionBg,
    },
    lineInfo: {
      flex: 1,
      gap: 3,
    },
    name: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md + 2,
      color: colors.heading,
    },
    nameStrikethrough: {
      textDecorationLine: 'line-through',
      color: colors.muted,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    unavailableBadge: {
      backgroundColor: colors.lightDelete,
      borderRadius: 6,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    unavailableBadgeText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.delete,
    },
    lineUnavailable: {
      opacity: 0.5,
    },
    warningRow: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
    },
    removalBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.lightDelete,
      borderRadius: radius.field,
      borderLeftWidth: 3,
      borderLeftColor: colors.delete,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      marginTop: spacing.lg,
      marginBottom: spacing.md,
    },
    removalBannerIcon: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.delete,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    removalBannerText: {
      flex: 1,
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.delete,
      lineHeight: typography.size.sm + 5,
    },
    qty: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    removeButton: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 24,
      height: 24,
      borderRadius: radius.control,
    },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    price: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md + 2,
      color: colors.muted,
    },

    activeOrders: {
      paddingBottom: spacing.xl,
    },

    totalBand: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.totalCream,
      paddingHorizontal: spacing.xl,
      minHeight: 74,
      gap: spacing.md,
    },
    totalLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.textSecondary,
    },
    totalValue: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md + 2,
      color: colors.orangeValue,
    },

    placeOrderArea: {
      backgroundColor: colors.card,
      paddingHorizontal: 23,
      paddingTop: 11,
      paddingBottom: 23,
    },
    placeOrderButton: {
      alignSelf: 'stretch',
      minHeight: s(69),
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      borderRadius: s(23),
      backgroundColor: colors.orangeDeep,
      ...(Platform.OS === 'web'
        ? ({ transition: 'background-color 150ms ease' } as ViewStyle)
        : null),
    },
    placeOrderButtonHovered:
      Platform.OS === 'web'
        ? ({ backgroundColor: colors.orangeValue } as ViewStyle)
        : {},
    placeOrderButtonDisabled: {
      backgroundColor: colors.disabled,
    },
    placeOrderLabel: {
      fontFamily: fonts.semibold,
      fontSize: 19,
      color: colors.textPrimary,
    },
    pausedMessage: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      textAlign: 'center',
      fontFamily: fonts.semibold,
      fontSize: typography.size.sm,
      color: colors.delete,
      marginTop: spacing.sm,
    },
    processingOverlayFull: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.lg,
    },
    processingText: {
      fontFamily: fonts.medium,
      fontSize: typography.size.md,
      color: colors.muted,
      textAlign: 'center',
    },
  });
};

export interface SegmentStyleOverrides {
  track?: ViewStyle;
  segment?: ViewStyle;
  segmentActive?: ViewStyle;
  label?: TextStyle;
  labelActive?: TextStyle;
}

export function createSegmentOverrides({
  colors,
  shadow,
}: Pick<Theme, 'colors' | 'shadow'>): SegmentStyleOverrides {
  return {
    track: {
      height: 68,
      borderRadius: 23,
      borderWidth: 2,
      borderColor: colors.borderSoft,
      backgroundColor: colors.trackBg,
      padding: 5,
    },
    segment: {
      borderRadius: 18,
    },
    segmentActive: {
      backgroundColor: colors.card,
      shadowColor: shadow.shadowColor,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 5,
      elevation: 1,
    },
    label: {
      fontSize: 19,
      fontWeight: '600',
      color: colors.inactiveTab,
    },
    labelActive: {
      color: colors.text,
    },
  };
}

export interface StepperStyleOverrides {
  pill?: ViewStyle;
  symbol?: TextStyle;
  count?: TextStyle;
}

export function createStepperOverrides({
  colors,
}: Pick<Theme, 'colors'>): StepperStyleOverrides {
  return {
    pill: {
      backgroundColor: colors.pillCream,
      height: 41,
      minWidth: 116,
      borderRadius: 22,
      justifyContent: 'center',
      alignItems: 'center',
    },
    symbol: {
      fontSize: 20,
      fontWeight: '600',
      color: colors.orangeDeep,
    },
    count: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.orangeValue,
    },
  };
}
