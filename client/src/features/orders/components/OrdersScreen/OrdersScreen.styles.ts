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
    headerBar: {
      backgroundColor: colors.pageBg,
      paddingBottom: spacing.xxl,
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
    emptyCartIcon: {
      opacity: 0.5,
    },

    heading: {
      fontFamily: fonts.extrabold,
      fontSize: 15,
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
    lineInfo: {
      flex: 1,
      gap: spacing.sm,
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
    name: {
      fontFamily: typography.family.regular,
      fontSize: s(typography.size.sm),
      lineHeight: s(typography.size.sm + 4),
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
      flexShrink: 1,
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
    removeButton: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 28,
      height: 28,
      borderRadius: radius.control,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    metaControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    metaStepper: {
      justifyContent: 'center',
    },
    price: {
      fontFamily: fonts.bold,
      fontSize: s(18),
      color: colors.price,
    },

    activeOrders: {
      paddingBottom: spacing.xl,
    },

    totalBand: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.totalCream,
      paddingHorizontal: spacing.lg,
      minHeight: 56,
      gap: spacing.sm,
    },
    totalLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    totalValue: {
      fontFamily: fonts.bold,
      fontSize: s(typography.size.lg),
      color: colors.orangeValue,
    },
    feeDisclaimer: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      alignSelf: 'center',
      width: isCompact ? '91%' : '96%',
      gap: spacing.m,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.pillCream,
      borderRadius: s(18),
      borderWidth: isCompact ? 1.5 : 2,
      borderColor: colors.focusE,
      marginTop: spacing.md,
      marginBottom: spacing.sm,
    },
    feeDisclaimerText: {
      ...typography.wrap,
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      lineHeight: typography.size.xs + 4,
      color: colors.warningText,
    },

    placeOrderArea: {
      backgroundColor: colors.card,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
    },
    placeOrderButton: {
      alignSelf: 'stretch',
      minHeight: s(48),
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      borderRadius: s(18),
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
      fontSize: 16,
      color: colors.textPrimary,
    },
    placeOrderAmount: {
      fontFamily: typography.family.medium,
      fontSize: 14,
      color: colors.textPrimary,
    },
    placeOrderContent: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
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
  fonts,
  radius,
}: Pick<
  Theme,
  'colors' | 'shadow' | 'fonts' | 'radius'
>): SegmentStyleOverrides {
  return {
    track: {
      height: 48,
      borderRadius: radius.field,
      borderWidth: 1,
      borderColor: colors.borderSoft,
      backgroundColor: colors.trackBg,
      padding: 4,
    },
    segment: {
      borderRadius: radius.field,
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
      fontFamily: fonts.semibold,
      fontSize: 15,
      color: colors.inactiveTab,
    },
    labelActive: {
      color: colors.text,
    },
  };
}
