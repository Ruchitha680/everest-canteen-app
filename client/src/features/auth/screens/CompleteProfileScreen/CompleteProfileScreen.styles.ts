import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { dimensions } from '../../../../theme/dimensions';

const CONTENT_MAX_WIDTH = 640;

export const createStyles = (
  { colors, fonts, spacing, typography, radius }: Theme,
  windowWidth: number,
  topInset: number = 0,
  bottomInset: number = 0,
) => {
  const isDesktop = windowWidth >= dimensions.desktopBreakpoint;

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    header: {
      backgroundColor: colors.background,
      paddingTop: 64 + topInset,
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
    successBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      backgroundColor: colors.lightGreen,
      borderColor: colors.greenBorder,
      borderWidth: 1,
      borderRadius: radius.button,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      marginTop: spacing.md,
    },
    successIcon: {
      width: 24,
      height: 24,
      minWidth: 24,
      borderRadius: 12,
      backgroundColor: colors.success,
      alignItems: 'center',
      justifyContent: 'center',
    },
    successIconText: {
      fontFamily: fonts.icons,
      fontSize: typography.size.sm,
      lineHeight: typography.size.sm,
      color: '#FFFFFF',
    },
    successText: {
      flexShrink: 1,
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      lineHeight: 20,
      color: colors.green,
      textAlign: 'center',
    },
  });
};
