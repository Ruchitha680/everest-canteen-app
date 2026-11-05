import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme/theme';
import { dimensions } from '../../theme/dimensions';

export interface ScreenBackHeaderSizes {
  backCircleSize?: number;
  backIconSize?: number;
  titleSize?: number;
}

export function createStyles(
  theme: Theme,
  topInset: number = 0,
  horizontalPadding?: number,
  sizes: ScreenBackHeaderSizes = {},
) {
  const { colors, spacing, typography } = theme;
  const backCircleSize = sizes.backCircleSize ?? 36;
  const titleSize = sizes.titleSize ?? typography.size.lg;

  return StyleSheet.create({
    headerBar: {
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingTop: spacing.m + topInset,
      paddingBottom: spacing.m,
      width: '100%',
    },
    headerBarBorderless: {
      borderBottomWidth: 0,
    },
    headerInner: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: horizontalPadding ?? spacing.xl,
    },
    headerGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s,
      flexShrink: 1,
    },
    backCircle: {
      width: backCircleSize,
      height: backCircleSize,
      borderRadius: backCircleSize / 2,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    screenTitle: {
      fontFamily: theme.typography.family.display,
      fontSize: titleSize,
      lineHeight: typography.lineHeightFor(titleSize),
      color: colors.heading,
      flexShrink: 1,
    },
  });
}
