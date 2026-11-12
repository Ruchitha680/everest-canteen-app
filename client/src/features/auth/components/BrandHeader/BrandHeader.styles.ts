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
} from '../../utils/layoutConstants';

export const createStyles = (
  { colors, typography }: Theme,
  variant: 'login' | 'signup',
  topInset: number = 0,
  scales?: (base: number) => number,
) => {
  const s = scales ?? ((base: number) => Math.round(base));
  const isLogin = variant === 'login';

  return StyleSheet.create({
    header: {
      backgroundColor: isLogin ? colors.brandHeader : colors.accent,
      alignItems: 'center',
      paddingTop: s(HEADER_PADDING_TOP) + topInset,
      paddingBottom: s(HEADER_BOTTOM_PADDING),
      gap: s(HEADER_GAP),
    },
    badge: {
      width: s(HEADER_BADGE_SIZE),
      height: s(HEADER_BADGE_SIZE),
      borderRadius: s(HEADER_BADGE_RADIUS),
      backgroundColor: isLogin ? colors.iconBg : colors.focusE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    icon: {
      width: s(HEADER_ICON_WIDTH),
      height: s(HEADER_ICON_HEIGHT),
    },
    appName: {
      fontFamily: typography.family.display,
      fontSize: typography.size[28],
      lineHeight: typography.lineHeight[28],
      color: colors.onPrimary,
      alignSelf: 'center',
      textAlign: 'center',
    },
  });
};
