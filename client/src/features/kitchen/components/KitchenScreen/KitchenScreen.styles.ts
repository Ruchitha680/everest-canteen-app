import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, spacing }: Theme,
  _isCompact = false,
  _sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.pageBg,
    },
    body: {
      flex: 1,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.xl + 4,
    },
    headerBar: {
      backgroundColor: colors.pageBg,
      paddingBottom: spacing.xxl,
    },
  });
