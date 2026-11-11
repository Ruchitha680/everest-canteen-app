import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme/theme';
import type { Responsive } from '../../utils/responsive';

export interface ScreenBackHeaderSizes {
  backCircleSize?: number;
  backIconSize?: number;
  titleSize?: number;
}

type ScreenBackHeaderVariant = 'default' | 'profile';

export function createStyles(
  theme: Theme,
  topInset: number = 0,
  responsive: Responsive,
  variant: ScreenBackHeaderVariant = 'default',
  horizontalPadding?: number,
  sizes: ScreenBackHeaderSizes = {},
) {
  const { colors, dimensions, profile, spacing, typography } = theme;
  const isProfile = variant === 'profile';
  const backCircleSize =
    sizes.backCircleSize ??
    (isProfile
      ? responsive.scale(profile.backButtonSize)
      : dimensions.backButtonSize);
  const titleSize =
    sizes.titleSize ??
    (isProfile
      ? responsive.scale(profile.headerTitleSize)
      : typography.size.lg);
  const contentPadding =
    horizontalPadding ??
    (isProfile && responsive.isCompact ? spacing.lg : spacing.xl);

  return StyleSheet.create({
    headerBar: {
      backgroundColor: isProfile ? colors.profilePageBg : colors.card,
      borderBottomWidth: dimensions.hairline,
      borderBottomColor: isProfile ? colors.profileDivider : colors.border,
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
      paddingHorizontal: contentPadding,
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
      backgroundColor: isProfile ? colors.profileControlBg : colors.actionBg,
      borderWidth: dimensions.hairline,
      borderColor: isProfile ? colors.profileControlBg : colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    screenTitle: {
      ...typography.wrap,
      fontFamily: isProfile
        ? typography.family.displayBold
        : typography.family.display,
      fontSize: titleSize,
      lineHeight: typography.lineHeightFor(titleSize),
      color: colors.heading,
    },
  });
}
