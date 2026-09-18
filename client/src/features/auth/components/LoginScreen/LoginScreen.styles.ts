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
const INTRO_SUBTITLE_GAP = 11;

/** Shared auth intro heading typography, reused by every auth screen so a
 * given screen's title/subtitle always match the Sign-In page. */
export const INTRO_TITLE_FONT = fonts.bold;
export const INTRO_TITLE_SIZE_COMPACT = 26;
export const INTRO_TITLE_SIZE_WIDE = 34;
export const INTRO_TITLE_LINE_HEIGHT_COMPACT = 31;
export const INTRO_TITLE_LINE_HEIGHT_WIDE = 41;
export const INTRO_SUBTITLE_SIZE = 19;
export const INTRO_SUBTITLE_LINE_HEIGHT = 24;

const SUBMIT_HEIGHT = 64;

/** Primary CTA label size, shared by every auth screen's primary button. */
export const SUBMIT_LABEL_SIZE = 18;

export const createStyles = (
  { colors, fonts, palette, radius, spacing, typography }: Theme,
  isCompact: boolean,
  topInset: number = 0,
  bottomInset: number = 0,
  scales?: (base: number) => number,
) => {
  const s = scales ?? ((base: number) => Math.round(base));
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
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
    scroll: {
      flex: 1,
    },
    formContainer: {
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingTop: INTRO_TOP_PADDING,
      paddingBottom: spacing.l + bottomInset,
    },
    form: {
      width: '100%',
      maxWidth: FORM_MAX_WIDTH,
      marginTop: spacing.md,
    },
    welcomeTitle: {
      fontFamily: INTRO_TITLE_FONT,
      fontSize: s(isCompact ? INTRO_TITLE_SIZE_COMPACT : INTRO_TITLE_SIZE_WIDE),
      lineHeight: s(
        isCompact
          ? INTRO_TITLE_LINE_HEIGHT_COMPACT
          : INTRO_TITLE_LINE_HEIGHT_WIDE,
      ),
      color: colors.introTitle,
      textAlign: 'left',
    },
    welcomeSubtitle: {
      fontFamily: fonts.regular,
      fontSize: s(INTRO_SUBTITLE_SIZE),
      lineHeight: s(INTRO_SUBTITLE_LINE_HEIGHT),
      color: colors.introMuted,
      textAlign: 'left',
      marginTop: INTRO_SUBTITLE_GAP,
      marginBottom: spacing.m,
    },
    submit: {
      height: s(SUBMIT_HEIGHT),
      borderRadius: radius.field,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    submitDisabled: {
      opacity: 0.7,
    },
    submitLabel: {
      fontFamily: fonts.semibold,
      fontSize: SUBMIT_LABEL_SIZE,
      color: palette.white,
    },
    registerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      marginTop: spacing.lg,
    },
    registerPrompt: {
      fontFamily: fonts.regular,
      fontSize: typography.size.md,
      color: colors.introMuted,
    },
    registerAction: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.md,
      color: colors.accent,
    },
    sessionNotice: {
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.md,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.field,
      backgroundColor: colors.badgeTint,
    },
    sessionNoticeText: {
      fontFamily: fonts.regular,
      fontSize: typography.size.sm,
      color: colors.accent,
      textAlign: 'center',
    },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      marginTop: spacing.md,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.field,
      backgroundColor: colors.lightDelete,
    },
    toastText: {
      fontFamily: fonts.regular,
      fontSize: typography.size.md,
      color: colors.delete,
      textAlign: 'center',
      flexShrink: 1,
    },
  });
};
