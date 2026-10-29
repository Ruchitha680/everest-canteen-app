import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import {
  FORM_MAX_WIDTH,
  INTRO_SUBTITLE_LINE_HEIGHT,
  INTRO_SUBTITLE_SIZE,
  INTRO_TITLE_FONT,
  INTRO_TITLE_LINE_HEIGHT_COMPACT,
  INTRO_TITLE_LINE_HEIGHT_WIDE,
  INTRO_TITLE_SIZE_COMPACT,
  INTRO_TITLE_SIZE_WIDE,
  SUBMIT_LABEL_SIZE,
} from '../../utils/layoutConstants';

const INTRO_SUBTITLE_GAP = 11;
const SUBMIT_HEIGHT = 64;

export const createStyles = (
  { colors, fonts, palette, radius, spacing, typography }: Theme,
  isCompact: boolean,
  scales?: (base: number) => number,
) => {
  const s = scales ?? ((base: number) => Math.round(base));
  return StyleSheet.create({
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
  });
};
