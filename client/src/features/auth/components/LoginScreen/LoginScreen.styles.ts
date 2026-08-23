import { StyleSheet } from 'react-native';
import { darkColors } from '../../../../theme/colors';
import type { Theme } from '../../../../theme/theme';

export const MOBILE_MAX_WIDTH = 900;
export const FORM_MAX_WIDTH = 580;

const INTRO_TOP_PADDING = 48;
const INTRO_TITLE_FONT = 'Georgia';
const INTRO_SUBTITLE_GAP = 11;
const BRAND_HEADER_YELLOW = '#ECA508';

export const createStyles = (
  { colors, fonts, palette, radius, spacing }: Theme,
  isCompact: boolean,
) => {
  const isDark = colors === darkColors;
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    header: {
      backgroundColor: BRAND_HEADER_YELLOW,
      alignItems: 'center',
      paddingTop: spacing.l * 2 + spacing.m,
      paddingBottom: 50,
      gap: spacing.m,
    },
    brandBadge: {
      width: 64,
      height: 64,
      borderRadius: 12,
      backgroundColor: isDark ? '#f6d07f' : '#eec97a',
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandIcon: {
      fontSize: 32,
    },
    appName: {
      fontFamily: fonts.semibold,
      fontSize: 30,
      color: palette.white,
    },
    scroll: {
      flex: 1,
    },
    formContainer: {
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingTop: INTRO_TOP_PADDING,
      paddingBottom: spacing.xxl,
    },
    form: {
      width: '100%',
      maxWidth: FORM_MAX_WIDTH,
    },
    welcomeTitle: {
      fontFamily: INTRO_TITLE_FONT,
      fontWeight: '700',
      fontSize: isCompact ? 26 : 34,
      lineHeight: isCompact ? 31 : 41,
      color: isDark ? colors.heading : '#4A4A4A',
      textAlign: 'left',
    },
    welcomeSubtitle: {
      fontFamily: fonts.regular,
      fontSize: 19,
      lineHeight: 24,
      color: isDark ? colors.textSecondary : '#A5A5A5',
      textAlign: 'left',
      marginTop: INTRO_SUBTITLE_GAP,
      marginBottom: spacing.xxl,
    },
    submit: {
      height: 64,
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
      fontSize: 18,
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
      fontSize: 16,
      color: isDark ? colors.textSecondary : '#A5A5A5',
    },
    registerAction: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      color: colors.accent,
    },
  });
};
