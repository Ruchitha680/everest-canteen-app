import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, fonts, spacing, typography }: Theme,
  _isCompact = false,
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
    notice: {
      fontFamily: fonts.medium,
      fontSize: s(typography.size.md),
      color: colors.heading,
      textAlign: 'center',
      paddingHorizontal: spacing.xl,
    },
  });
};
