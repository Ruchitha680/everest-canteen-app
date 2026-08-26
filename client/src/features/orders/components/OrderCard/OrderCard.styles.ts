import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { palette } from '../../../../theme/colors';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  fonts,
  shadow,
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
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    orderIdBlock: {
      gap: 3,
    },
    orderId: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md + 6,
      color: colors.heading,
    },
    timestamp: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    badgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
      backgroundColor: colors.pillCream,
      borderRadius: radius.statusPill,
      paddingHorizontal: 16,
      paddingVertical: 8,
      alignSelf: 'flex-start',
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
    },
    userName: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.text,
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
      fontFamily: typography.family.regular,
      fontSize: typography.size.md + 2,
      color: colors.text,
      flexShrink: 1,
    },
    lineLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 1,
    },
    lineLabelUnavailable: {
      textDecorationLine: 'line-through',
      color: colors.muted,
    },
    unavailableBadge: {
      backgroundColor: colors.lightDelete,
      borderRadius: 6,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    unavailableBadgeText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.delete,
    },
    lineAmount: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md + 2,
      color: colors.muted,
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
      fontFamily: fonts.medium,
      fontSize: typography.size.md + 2,
      color: colors.textSecondary,
    },
    totalValue: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.orangeValue,
    },
    markDoneButton: {
      alignSelf: 'stretch',
      backgroundColor: palette.brandYellow,
      borderRadius: radius.field,
      minHeight: 52,
      paddingHorizontal: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    markDonePressed: {
      opacity: 0.85,
    },
    markDoneLabel: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.md,
      color: colors.textOnAccent,
    },
  });
