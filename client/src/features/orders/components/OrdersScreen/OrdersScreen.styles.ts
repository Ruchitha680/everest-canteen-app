import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography, dimensions, fonts }: Theme,
  isCompact = false,
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    body: {
      flex: 1,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.xl,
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
      borderRadius: 28,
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      color: colors.heading,
      marginVertical: spacing.md,
    },
    list: {
      flex: 1,
    },
    lineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      gap: spacing.md,
    },
    lineDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    imageBox: {
      width: 56,
      height: 56,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: colors.actionBg,
    },
    lineInfo: {
      flex: 1,
      gap: 2,
    },
    name: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.text,
    },
    qty: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    removeButton: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 32,
      height: 32,
      borderRadius: radius.control,
    },
    price: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.heading,
    },

    paymentNotice: {
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.danger,
      textAlign: 'center',
      marginTop: -spacing.md,
    },

    paymentNoticeSuccess: {
      color: colors.green,
    },

    activeOrders: {
      gap: spacing.lg,
      paddingBottom: spacing.xl,
    },

    totalBand: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.accentSoft,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xl,
      gap: spacing.md,
    },
    totalLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.lg,
      color: colors.heading,
    },
    totalValue: {
      fontFamily: fonts.extrabold,
      fontSize: typography.size.xl,
      color: colors.accent,
    },

    placeOrderButton: {
      marginTop: spacing.lg,
      marginBottom: spacing.xl,
      alignSelf: 'stretch',
      minHeight: isCompact ? 64 : 96,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      borderRadius: radius.button,
      backgroundColor: colors.accent,
    },
    placeOrderButtonDisabled: {
      backgroundColor: colors.disabled,
    },
    placeOrderLabel: {
      fontFamily: fonts.bold,
      fontSize: typography.size.lg,
      color: colors.textOnAccent,
    },
  });
