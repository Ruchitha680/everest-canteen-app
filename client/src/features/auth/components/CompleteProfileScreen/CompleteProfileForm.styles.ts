import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { dimensions } from '../../../../theme/dimensions';
import {
  INTRO_TITLE_FONT,
  MOBILE_MAX_WIDTH,
} from '../../utils/layoutConstants';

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
      fontSize: isWide ? typography.size[24] : typography.size[20],
      lineHeight: isWide
        ? typography.lineHeight[24]
        : typography.lineHeight[20],
      color: colors.introTitle,
      textAlign: 'left',
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size[14],
      lineHeight: typography.lineHeight[14],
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
      fontSize: typography.iconSize.md,
      lineHeight: typography.iconSize.md,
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
  });
};
