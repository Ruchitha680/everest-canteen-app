import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { palette } from '../../../../theme/colors';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  shadow,
  dimensions,
}: Theme) =>
  StyleSheet.create({
    card: {
      width: '100%',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      borderRadius: radius.card,
      padding: spacing.lg,
      gap: spacing.md,
      marginBottom: spacing.lg,
      ...shadow,
    },
    chefDeliveredCard: {
      borderWidth: 0,
      borderRadius: 24,
      padding: 16,
      gap: 12,
    },
    chefCancelledCard: {
      borderWidth: 0,
      borderRadius: 32,
      padding: 16,
      gap: 12,
    },
    chefCancelledBadge: {
      backgroundColor: colors.cardBorderWarm,
      minHeight: 40,
      paddingHorizontal: 16,
    },
    chefCancelledDivider: {
      marginHorizontal: 0,
    },
    chefOngoingCard: {
      borderWidth: 0,
      borderRadius: 28,
      padding: 16,
      gap: 12,
    },
    chefOngoingActions: {
      width: '100%',
      gap: 12,
      flexDirection: 'row-reverse',
    },
    chefOngoingActionsWeb: {
      alignSelf: 'flex-end',
      width: 'auto',
    },
    chefOngoingButton: {
      minHeight: 44,
      borderRadius: 24,
      paddingHorizontal: 16,
    },
    chefOngoingAcceptButton: { flex: 2 },
    chefOngoingCancelButton: { flex: 1 },
    chefOngoingButtonLabel: {
      fontSize: typography.size.md,
    },
    chefOngoingCookingRequest: {
      alignSelf: 'stretch',
      backgroundColor: colors.tint,
      borderRadius: 18,
      paddingHorizontal: 16,
      paddingVertical: 8,
      gap: 2,
    },
    chefOngoingCookingLabel: {
      alignSelf: 'stretch',
      fontFamily: typography.family.bold,
      fontSize: typography.size.sm,
      color: colors.text,
      textAlign: 'left',
    },
    chefOngoingCookingText: {
      alignSelf: 'stretch',
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeight[24],
      color: colors.text,
      textAlign: 'left',
      ...typography.wrap,
    },
    deliveredOrderId: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    deliveredBadge: {
      backgroundColor: colors.pillCream,
      minHeight: 40,
      paddingHorizontal: 20,
    },
    deliveredBadgeText: {
      color: colors.text,
      fontSize: typography.size.sm,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    orderIdBlock: {
      gap: 3,
      flex: 1,
      minWidth: 0,
    },
    orderId: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm + 1,
      color: colors.heading,
    },
    timestamp: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    headerEnd: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 0,
    },
    badgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
      backgroundColor: colors.pillCream,
      borderRadius: radius.statusPill,
      minHeight: 32,
      paddingHorizontal: 16,
      paddingVertical: 6,
    },
    badgeRowDone: {
      backgroundColor: colors.lightGreen,
    },
    badgeDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.orangeDeep,
    },
    badgeDotDone: {
      backgroundColor: colors.success,
    },
    badge: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.orangeValue,
    },
    badgeDone: {
      color: colors.green,
    },
    headerDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.cardBorderWarm,
      marginHorizontal: -spacing.lg,
    },
    userRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    userIdentity: {
      gap: 2,
      flexShrink: 1,
      minWidth: 0,
    },
    userName: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    deliveredName: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.text,
    },
    deliveredLineLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.text,
    },
    deliveredLineAmount: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.md,
      color: colors.text,
    },
    deliveredAt: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    userPhone: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    lines: {
      gap: spacing.sm,
    },
    lineRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    lineLabel: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    lineAmount: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.sm,
      color: colors.text,
    },
    cookingRequest: {
      alignSelf: 'stretch',
      backgroundColor: colors.card,
      borderRadius: radius.field,
      borderWidth: 1.5,
      borderColor: colors.accent,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      justifyContent: 'center',
    },
    cookingRequestLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.accent,
    },
    cookingRequestText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
      lineHeight: typography.lineHeight[12],
      color: colors.accent,
      ...typography.wrap,
    },
    totalBand: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.totalCream,
      borderRadius: 18,
      paddingHorizontal: spacing.lg,
      minHeight: 56,
    },
    totalLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    totalValue: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.orangeValue,
    },
    refundPanel: {
      backgroundColor: colors.totalCream,
      borderRadius: 18,
      padding: spacing.md,
      gap: spacing.md,
    },
    refundPanelHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    refundIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.card,
    },
    refundCheck: {
      color: colors.success,
      fontSize: typography.size.lg,
      fontFamily: typography.family.bold,
    },
    refundHeadingBlock: { flex: 1, gap: 2 },
    refundTitle: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    refundSubtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    refundAmount: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    refundDescription: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[20],
      color: colors.text,
    },
    refundFootnote: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[20],
      color: colors.muted,
    },
    refundReference: { gap: spacing.xs },
    refundReferenceLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    refundReferenceValue: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    footerBand: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      minHeight: 56,
      borderRadius: 18,
      borderWidth: 1,
      paddingHorizontal: spacing.lg,
    },
    footerCancel: {
      backgroundColor: 'transparent',
      borderColor: colors.cancelInk,
    },
    footerCancelCompact: {
      width: 160,
      minHeight: 44,
      paddingHorizontal: spacing.md,
    },
    footerCancelWeb: {
      alignSelf: 'flex-end',
    },
    footerCancelMobile: {
      width: '100%',
    },
    footerCancelLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.cancelInk,
    },
    footerAccent: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    footerAccentLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.textOnAccent,
    },
    footerPlain: {
      backgroundColor: 'transparent',
      borderColor: colors.cancelInk,
    },
    footerReorder: {
      width: '100%',
      height: dimensions.orderReorderButtonHeight,
      minHeight: dimensions.orderReorderButtonHeight,
      borderWidth: 0,
      borderColor: colors.orderReorderBg,
      borderRadius: radius.orderReorderButton,
      backgroundColor: colors.orderReorderBg,
      paddingHorizontal: spacing.md,
    },
    footerReorderHovered: {
      backgroundColor: colors.orderReorderHover,
    },
    footerReorderPressed: {
      backgroundColor: colors.orderReorderPressed,
    },
    footerReorderDisabled: {
      backgroundColor: colors.disabledSurface,
    },
    footerPlainLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.cancelInk,
    },
    footerReorderLabel: {
      fontFamily: typography.family.bold,
      fontSize: typography.size[17],
      color: colors.textOnAccent,
    },
    footerReorderDisabledLabel: {
      color: colors.disabled,
    },
    footerLabel: {
      flexShrink: 1,
      minWidth: 0,
      textAlign: 'center',
    },
    footerDisabled: {
      opacity: 0.5,
    },
    footerPressed: {
      opacity: 0.85,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 0,
    },
    headerAction: {
      borderRadius: radius.statusPill,
      minHeight: 32,
      paddingHorizontal: 16,
      paddingVertical: 6,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs + 2,
    },
    headerActionSolid: {
      backgroundColor: palette.brandYellow,
    },
    headerActionSolidPressed: {
      opacity: 0.85,
    },
    headerActionSolidLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.textOnAccent,
    },
    headerActionOutline: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.deleteBorder,
    },
    headerActionOutlinePressed: {
      opacity: 0.7,
    },
    headerActionOutlineLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.delete,
    },
    badgeRowAccepted: {
      backgroundColor: colors.accentSoft,
    },
    badgeDotAccepted: {
      backgroundColor: colors.accent,
    },
    badgeAccepted: {
      color: colors.warningText,
    },
    badgeRowCancelled: {
      backgroundColor: colors.lightDelete,
    },
    badgeDotCancelled: {
      backgroundColor: colors.delete,
    },
    badgeCancelled: {
      color: colors.delete,
    },
  });
