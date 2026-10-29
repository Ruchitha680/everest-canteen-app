import strings from '../../../constants/strings.json';
import { fonts } from '../../../theme/fonts';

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
} = strings.styles.authHeader;

export const HEADER_PADDING_TOP = paddingTop;
export const HEADER_BOTTOM_PADDING = paddingBottom;
export const HEADER_GAP = gap;
export const HEADER_BADGE_SIZE = badgeSize;
export const HEADER_BADGE_RADIUS = badgeRadius;
export const HEADER_ICON_WIDTH = iconWidth;
export const HEADER_ICON_HEIGHT = iconHeight;
export const INTRO_TITLE_FONT = fonts.bold;
