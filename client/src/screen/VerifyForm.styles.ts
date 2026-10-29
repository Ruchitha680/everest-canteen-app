import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/theme';
import {
  INTRO_SUBTITLE_LINE_HEIGHT,
  INTRO_SUBTITLE_SIZE,
  INTRO_TITLE_FONT,
  INTRO_TITLE_LINE_HEIGHT_COMPACT,
  INTRO_TITLE_LINE_HEIGHT_WIDE,
  INTRO_TITLE_SIZE_COMPACT,
  INTRO_TITLE_SIZE_WIDE,
  FORM_MAX_WIDTH,
} from '../features/auth/utils/layoutConstants';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

export const createStyles = (
  theme: Theme,
  isCompact: boolean,
  scales?: (base: number) => number,
) => {
  const s = scales ?? ((base: number) => Math.round(base));
  return StyleSheet.create({
    content: {
      flex: 1,
    },
    contentScroll: {
      alignItems: 'center',
      paddingHorizontal: spacing.l,
      paddingTop: spacing.md,
      paddingBottom: spacing.xxl,
    },
    form: {
      width: '100%',
      maxWidth: FORM_MAX_WIDTH,
    },
    backLink: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: theme.colors.textSecondary,
      marginBottom: spacing.l,
    },
    title: {
      fontFamily: INTRO_TITLE_FONT,
      fontSize: s(isCompact ? INTRO_TITLE_SIZE_COMPACT : INTRO_TITLE_SIZE_WIDE),
      lineHeight: s(
        isCompact
          ? INTRO_TITLE_LINE_HEIGHT_COMPACT
          : INTRO_TITLE_LINE_HEIGHT_WIDE,
      ),
      color: theme.colors.introTitle,
      textAlign: 'left',
      marginBottom: spacing.s,
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: s(INTRO_SUBTITLE_SIZE),
      lineHeight: s(INTRO_SUBTITLE_LINE_HEIGHT),
      color: theme.colors.introMuted,
      textAlign: 'left',
      marginBottom: spacing.l,
    },
    buttonContainer: {
      marginTop: spacing.m,
      paddingTop: 4,
    },
    hints: {
      marginTop: spacing.m,
    },
    hint: {
      fontFamily: typography.family.regular,
      fontSize: 11,
      lineHeight: 20,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.s,
    },
    recheckLink: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: theme.colors.error,
      textAlign: 'center',
      marginTop: spacing.m,
    },
  });
};
