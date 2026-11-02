import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, spacing, typography }: Theme,
  isCompact = false,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    totalBand: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.totalCream,
      paddingHorizontal: spacing.lg,
      minHeight: 56,
      gap: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.cardBorderWarm,
    },
    totalLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    totalValue: {
      fontFamily: typography.family.bold,
      fontSize: typography.size.lg,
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
      color: colors.warningText,
      fontSize: typography.size.xs,
      lineHeight: typography.lineHeight[12],
    },
  });
};
