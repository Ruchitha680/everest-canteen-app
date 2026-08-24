import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, spacing, typography, fonts }: Theme) =>
  ({
    card: {
      backgroundColor: colors.card,
      borderRadius: 23,
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      overflow: 'hidden',
      paddingTop: spacing.lg,
      paddingHorizontal: spacing.lg,
      gap: spacing.sm,
    },

    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 48,
    },
    orderIdBlock: {
      gap: 3,
    },
    orderId: {
      fontFamily: fonts.semibold,
      fontSize: 20,
      color: colors.heading,
    },
    badgeRow: {
      flexDirection: 'row',
      gap: 8,
      backgroundColor: colors.pillCream,
      borderRadius: 24,
      paddingHorizontal: 20,
      paddingVertical: 9,
      minWidth: 172,
      minHeight: 47,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'flex-start',
    },
    badgeDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.orangeDeep,
    },
    badge: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm + 2,
      color: colors.orangeValue,
    },
    timestamp: {
      fontFamily: fonts.regular,
      fontSize: 16,
      color: colors.muted,
      marginTop: -spacing.xs,
      marginBottom: spacing.xs,
    },

    lines: {
      marginTop: spacing.xs,
      gap: spacing.xs,
    },
    lineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 37,
    },
    lineLabel: {
      fontFamily: fonts.regular,
      fontSize: 18,
      color: colors.textSecondary,
    },
    lineAmount: {
      fontFamily: fonts.regular,
      fontSize: 17,
      color: colors.muted,
    },

    totalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.totalCream,
      minHeight: 72,
      paddingHorizontal: spacing.lg,
      marginHorizontal: -spacing.lg,
      marginTop: spacing.md,
      marginBottom: 0,
      gap: spacing.sm,
    },
    totalLabel: {
      fontFamily: fonts.medium,
      fontSize: 18,
      color: colors.muted,
    },
    totalValue: {
      fontFamily: fonts.display,
      fontSize: 25,
      color: colors.orangeValue,
    },
  }) as const;
