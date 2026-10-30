import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { FORM_MAX_WIDTH } from '../../utils/layoutConstants';

const INTRO_SUBTITLE_GAP = 11;
const SUBMIT_HEIGHT = 64;

export const createStyles = (
  { colors, palette, radius, spacing, typography }: Theme,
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
      fontFamily: typography.family.bold,
      fontSize: isCompact ? typography.size[20] : typography.size[24],
      lineHeight: isCompact
        ? typography.lineHeight[20]
        : typography.lineHeight[24],
      color: colors.introTitle,
      textAlign: 'left',
    },
    welcomeSubtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size[14],
      lineHeight: typography.lineHeight[14],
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
      fontFamily: typography.family.regular,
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
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.introMuted,
    },
    registerAction: {
      fontFamily: typography.family.semibold,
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
      fontFamily: typography.family.semibold,
      fontSize: typography.size[14],
      color: palette.white,
    },
  });
};
