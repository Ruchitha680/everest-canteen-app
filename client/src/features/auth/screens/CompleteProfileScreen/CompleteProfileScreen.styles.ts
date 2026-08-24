import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

const DESKTOP_BREAKPOINT = 768;
const CONTENT_MAX_WIDTH = 640;

export const createStyles = (
  { colors, fonts, spacing, typography, radius, palette }: Theme,
  windowWidth: number,
) => {
  const isDesktop = windowWidth >= DESKTOP_BREAKPOINT;

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    header: {
      backgroundColor: colors.background,
      paddingTop: 64,
      paddingBottom: isDesktop ? 40 : 32,
      paddingHorizontal: spacing.xl,
      alignItems: 'center',
    },
    title: {
      fontFamily: typography.family.display,
      fontSize: 40,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.textPrimary,
      opacity: 0.72,
      textAlign: 'center',
      marginTop: spacing.xs,
    },
    scrollContent: {
      flexGrow: 1,
      width: '100%',
      maxWidth: isDesktop ? CONTENT_MAX_WIDTH : '100%',
      alignSelf: 'center',
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.lg,
      paddingBottom: spacing.xxl * 2,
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
    successBanner: {
      backgroundColor: colors.lightGreen,
      borderColor: colors.greenBorder,
      borderWidth: 1,
      borderRadius: radius.button,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      marginTop: spacing.sm,
      marginBottom: spacing.lg,
    },
    successBannerText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.green,
      textAlign: 'center',
    },
    actions: {
      marginTop: spacing.sm,
    },
    helpButton: {
      position: 'absolute',
      right: spacing.xl,
      bottom: spacing.xl,
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: palette.white,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 8,
      elevation: 4,
    },
    helpIcon: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xl,
      lineHeight: typography.size.xl,
      color: palette.textOnAccentInk,
    },
  });
};
