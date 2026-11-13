import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, spacing, typography }: Theme,
  isCompact = false,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
  compactSpacing = false,
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    notice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      alignSelf: 'stretch',
      gap: spacing.xs,
      paddingVertical: spacing.md,
      paddingHorizontal: isCompact ? spacing.sm : spacing.lg,
      backgroundColor: colors.pillCream,
      borderRadius: s(16),
      marginTop: compactSpacing ? 0 : spacing.md,
      marginBottom: compactSpacing ? 0 : spacing.md,
    },
    icon: {
      lineHeight: s(typography.lineHeight[14]),
    },
    text: {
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
