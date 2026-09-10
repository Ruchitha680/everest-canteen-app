import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { dimensions } from '../../../../theme/dimensions';
import {
  INTRO_TITLE_FONT,
  INTRO_TITLE_SIZE_COMPACT,
  INTRO_TITLE_SIZE_WIDE,
  INTRO_TITLE_LINE_HEIGHT_COMPACT,
  INTRO_TITLE_LINE_HEIGHT_WIDE,
  INTRO_SUBTITLE_SIZE,
  INTRO_SUBTITLE_LINE_HEIGHT,
  MOBILE_MAX_WIDTH,
} from '../../components/LoginScreen/LoginScreen.styles';

const CONTENT_MAX_WIDTH = 640;

export const createStyles = (
  { colors, fonts, spacing, typography, radius }: Theme,
  windowWidth: number,
  topInset: number = 0,
  bottomInset: number = 0,
) => {
  const isDesktop = windowWidth >= dimensions.desktopBreakpoint;
  const isWide = windowWidth > MOBILE_MAX_WIDTH;

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    header: {
      width: '100%',
      maxWidth: isDesktop ? CONTENT_MAX_WIDTH : '100%',
      alignSelf: 'center',
      paddingHorizontal: spacing.xl,
      paddingTop: 64 + topInset,
      paddingBottom: isDesktop ? 40 : 32,
      alignItems: 'flex-start',
    },
    title: {
      fontFamily: INTRO_TITLE_FONT,
      fontSize: isWide ? INTRO_TITLE_SIZE_WIDE : INTRO_TITLE_SIZE_COMPACT,
      lineHeight: isWide
        ? INTRO_TITLE_LINE_HEIGHT_WIDE
        : INTRO_TITLE_LINE_HEIGHT_COMPACT,
      color: colors.introTitle,
      textAlign: 'left',
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: INTRO_SUBTITLE_SIZE,
      lineHeight: INTRO_SUBTITLE_LINE_HEIGHT,
      color: colors.introMuted,
      textAlign: 'left',
      marginTop: spacing.xs,
    },
    scrollContent: {
      flexGrow: 1,
      width: '100%',
      maxWidth: isDesktop ? CONTENT_MAX_WIDTH : '100%',
      alignSelf: 'center',
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.lg,
      paddingBottom: spacing.xxl * 2 + bottomInset,
    },
    backRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      paddingVertical: spacing.sm,
      paddingRight: spacing.lg,
      marginBottom: spacing.md,
    },
    backChevron: {
      fontFamily: fonts.icons,
      fontSize: typography.size.md,
      lineHeight: typography.size.md,
      color: colors.muted,
      marginRight: spacing.xs,
    },
    backText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.muted,
    },
    errorBanner: {
      backgroundColor: colors.lightDelete,
      borderColor: colors.delete,
      borderWidth: 1,
      borderRadius: radius.button,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      marginTop: spacing.sm,
      marginBottom: spacing.lg,
    },
    errorBannerText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.delete,
      textAlign: 'center',
    },
    actions: {
      marginTop: spacing.sm,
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
      backgroundColor: colors.lightGreen,
    },
    toastText: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      color: colors.green,
      textAlign: 'center',
      flexShrink: 1,
    },
  });
};
