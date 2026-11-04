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
    feeDisclaimer: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      alignSelf: 'stretch',
      gap: spacing.xs,
      paddingVertical: spacing.md,
      paddingHorizontal: isCompact ? spacing.sm : spacing.lg,
      backgroundColor: colors.pillCream,
      borderRadius: s(16),
      marginTop: spacing.md,
      marginBottom: spacing.md,
    },
    feeDisclaimerIcon: {
      marginTop: 1,
    },
    feeDisclaimerText: {
      ...typography.wrap,
      flex: 1,
      color: colors.text,
      fontFamily: typography.family.semibold,
      fontSize: s(typography.size.sm),
      lineHeight: s(typography.lineHeight[14]),
      letterSpacing: typography.letterSpacing.tight,
    },
  });
};
