import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  fonts,
}: Theme) =>
  ({
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.ticketCard,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: spacing.lg,
      gap: spacing.sm,
    },

    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    orderId: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
    },
    badge: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.xs,
      color: colors.accent,
      backgroundColor: colors.accentSoft,
      borderRadius: radius.statusPill,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs / 2,
      overflow: 'hidden',
    },
    timestamp: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },

    lines: {
      marginTop: spacing.xs,
      gap: spacing.xs,
    },
    lineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    lineLabel: {
      fontFamily: fonts.regular,
      fontSize: typography.size.md,
      color: colors.text,
    },
    lineAmount: {
      fontFamily: fonts.medium,
      fontSize: typography.size.md,
      color: colors.text,
    },

    totalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderTopWidth: 1,
      borderTopColor: colors.cardBorder,
      paddingTop: spacing.sm,
      marginTop: spacing.xs,
    },
    totalLabel: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    totalValue: {
      fontFamily: fonts.extrabold,
      fontSize: typography.size.lg,
      color: colors.accent,
    },
  }) as const;
