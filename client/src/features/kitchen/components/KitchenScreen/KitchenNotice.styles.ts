import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, fonts, spacing, typography }: Theme,
  _isCompact = false,
  _sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.pageBg,
    },
    notice: {
      fontFamily: fonts.medium,
      fontSize: typography.size.md,
      color: colors.heading,
      textAlign: 'center',
      paddingHorizontal: spacing.xl,
    },
  });
};
