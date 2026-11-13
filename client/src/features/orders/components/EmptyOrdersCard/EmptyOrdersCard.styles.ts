import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography }: Theme,
  _isCompact = false,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorderWarm,
      borderRadius: radius.card,
      padding: spacing.lg,
      marginBottom: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: s(160),
    },
    text: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.muted,
      textAlign: 'center',
    },
  });
};
