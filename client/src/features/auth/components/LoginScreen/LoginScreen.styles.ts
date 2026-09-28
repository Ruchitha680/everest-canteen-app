import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { fonts } from '../../../../theme/fonts';
import strings from '../../../../constants/strings.json';

export const MOBILE_MAX_WIDTH = 900;
export const FORM_MAX_WIDTH = 460;

const {
  paddingTop,
  paddingBottom,
  gap,
  badgeSize,
  badgeRadius,
  iconWidth,
  iconHeight,
  wordmarkSize,
} = strings.styles.authHeader;

export const HEADER_PADDING_TOP = paddingTop;
export const HEADER_BOTTOM_PADDING = paddingBottom;
export const HEADER_GAP = gap;
export const HEADER_BADGE_SIZE = badgeSize;
export const HEADER_BADGE_RADIUS = badgeRadius;
export const HEADER_ICON_WIDTH = iconWidth;
export const HEADER_ICON_HEIGHT = iconHeight;
export const HEADER_WORDMARK_SIZE = wordmarkSize;

const INTRO_TOP_PADDING = 16;

/** Shared auth intro heading typography, reused by every auth screen so a
 * given screen's title/subtitle always match the Sign-In page. */
export const INTRO_TITLE_FONT = fonts.bold;
export const INTRO_TITLE_SIZE_COMPACT = 26;
export const INTRO_TITLE_SIZE_WIDE = 34;
export const INTRO_TITLE_LINE_HEIGHT_COMPACT = 31;
export const INTRO_TITLE_LINE_HEIGHT_WIDE = 41;
export const INTRO_SUBTITLE_SIZE = 19;
export const INTRO_SUBTITLE_LINE_HEIGHT = 24;

/** Primary CTA label size, shared by every auth screen's primary button. */
export const SUBMIT_LABEL_SIZE = 18;

export const createStyles = (
  { colors, spacing }: Theme,
  bottomInset: number = 0,
) => {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    scroll: {
      flex: 1,
    },
    formContainer: {
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingTop: INTRO_TOP_PADDING,
      paddingBottom: spacing.l + bottomInset,
    },
  });
};
