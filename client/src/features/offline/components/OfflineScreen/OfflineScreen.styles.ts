import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export interface OfflineScreenLayout {
  scale: (base: number) => number;
  isCompact: boolean;
}

export const createStyles = (
  { colors, dimensions, radius, spacing, typography }: Theme,
  { scale, isCompact }: OfflineScreenLayout,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: isCompact ? scale(28) : scale(48),
    },
    content: {
      width: '100%',
      maxWidth: scale(460),
      alignItems: 'center',
    },
    iconBadge: {
      width: dimensions.offlineBadgeSize,
      height: dimensions.offlineBadgeSize,
      borderRadius: dimensions.offlineBadgeSize / 2,
      backgroundColor: colors.iconTileBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xl,
    },
    title: {
      fontFamily: typography.family.display,
      fontSize: typography.size[32],
      lineHeight: typography.lineHeight[32],
      color: colors.heading,
      textAlign: 'center',
    },
    message: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeightFor(typography.size.md),
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: spacing.md,
      maxWidth: scale(340),
    },
    buttonWrap: {
      marginTop: spacing.xxl,
      alignSelf: 'stretch',
      alignItems: 'center',
    },
    retryButton: {
      backgroundColor: colors.accent,
      borderRadius: radius.appButton,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.l,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.s,
    },
    retryButtonDisabled: {
      opacity: 0.5,
    },
    retryLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      lineHeight: typography.lineHeightFor(typography.size.md),
      color: colors.textOnAccent,
      textAlign: 'center',
    },
  });
