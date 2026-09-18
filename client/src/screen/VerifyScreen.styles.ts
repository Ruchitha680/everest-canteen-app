import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/theme';
import { radius, spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import {
  INTRO_TITLE_FONT,
  INTRO_TITLE_SIZE_COMPACT,
  INTRO_TITLE_SIZE_WIDE,
  INTRO_TITLE_LINE_HEIGHT_COMPACT,
  INTRO_TITLE_LINE_HEIGHT_WIDE,
  INTRO_SUBTITLE_SIZE,
  INTRO_SUBTITLE_LINE_HEIGHT,
  FORM_MAX_WIDTH,
  HEADER_PADDING_TOP,
  HEADER_BOTTOM_PADDING,
  HEADER_GAP,
  HEADER_BADGE_SIZE,
  HEADER_BADGE_RADIUS,
  HEADER_ICON_WIDTH,
  HEADER_ICON_HEIGHT,
  HEADER_WORDMARK_SIZE,
} from '../features/auth/components/LoginScreen/LoginScreen.styles';

export const createStyles = (
  theme: Theme,
  isCompact: boolean,
  topInset: number = 0,
  scales?: (base: number) => number,
) => {
  const s = scales ?? ((base: number) => Math.round(base));
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.surface,
    },
    header: {
      backgroundColor: theme.colors.accent,
      alignItems: 'center',
      paddingTop: HEADER_PADDING_TOP + topInset,
      paddingBottom: HEADER_BOTTOM_PADDING,
      gap: HEADER_GAP,
    },
    brandBadge: {
      width: HEADER_BADGE_SIZE,
      height: HEADER_BADGE_SIZE,
      borderRadius: HEADER_BADGE_RADIUS,
      backgroundColor: theme.colors.focusE,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandIcon: {
      width: HEADER_ICON_WIDTH,
      height: HEADER_ICON_HEIGHT,
    },
    brandName: {
      fontFamily: typography.family.semibold,
      fontSize: HEADER_WORDMARK_SIZE,
      color: theme.colors.textOnAccent,
    },
    content: {
      flex: 1,
    },
    contentScroll: {
      flexGrow: 1,
      alignItems: 'center',
      paddingHorizontal: spacing.l,
      paddingTop: spacing.md,
      paddingBottom: spacing.xxl,
    },
    form: {
      width: '100%',
      maxWidth: FORM_MAX_WIDTH,
      marginTop: spacing.md,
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
    linkSentWrap: {
      marginTop: spacing.s,
    },
    linkSentBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      backgroundColor: theme.colors.lightGreen,
      borderColor: theme.colors.greenBorder,
      borderWidth: 1,
      borderRadius: radius.m,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
    linkSentIcon: {
      width: 24,
      height: 24,
      minWidth: 24,
      borderRadius: 12,
      backgroundColor: theme.colors.success,
      alignItems: 'center',
      justifyContent: 'center',
    },
    linkSentText: {
      flexShrink: 1,
      fontFamily: typography.family.regular,
      fontSize: 12,
      lineHeight: 18,
      color: theme.colors.green,
      textAlign: 'center',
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
    alreadyRegisteredActions: {
      marginTop: spacing.m,
    },
    completingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    completingText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
  });
};
