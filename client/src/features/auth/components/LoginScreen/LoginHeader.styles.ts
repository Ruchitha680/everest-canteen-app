import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import {
  HEADER_BADGE_RADIUS,
  HEADER_BADGE_SIZE,
  HEADER_BOTTOM_PADDING,
  HEADER_GAP,
  HEADER_ICON_HEIGHT,
  HEADER_ICON_WIDTH,
  HEADER_PADDING_TOP,
  HEADER_WORDMARK_SIZE,
} from './LoginScreen.styles';

export const createStyles = (
  { colors, fonts, palette }: Theme,
  topInset: number = 0,
  scales?: (base: number) => number,
) => {
  const s = scales ?? ((base: number) => Math.round(base));
  return StyleSheet.create({
    header: {
      backgroundColor: colors.brandHeader,
      alignItems: 'center',
      paddingTop: s(HEADER_PADDING_TOP) + topInset,
      paddingBottom: s(HEADER_BOTTOM_PADDING),
      gap: s(HEADER_GAP),
    },
    brandBadge: {
      width: s(HEADER_BADGE_SIZE),
      height: s(HEADER_BADGE_SIZE),
      borderRadius: s(HEADER_BADGE_RADIUS),
      backgroundColor: colors.badgeTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandIcon: {
      width: s(HEADER_ICON_WIDTH),
      height: s(HEADER_ICON_HEIGHT),
    },
    appName: {
      fontFamily: fonts.semibold,
      fontSize: s(HEADER_WORDMARK_SIZE),
      color: palette.white,
    },
  });
};
