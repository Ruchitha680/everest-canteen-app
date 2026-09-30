import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface AppHeaderStyleParams {
  compact: boolean;
  topInset: number;
  hasSearchBar?: boolean;
}

export const createStyles = (
  { colors, radius, spacing, typography, fonts, dimensions }: Theme,
  { compact, topInset, hasSearchBar = false }: AppHeaderStyleParams,
) =>
  StyleSheet.create({
    header: {
      paddingTop: (compact ? spacing.md : spacing.xl) + topInset,
      paddingBottom: hasSearchBar ? 0 : spacing.md,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    greetingBlock: {
      flex: 1,
      flexShrink: 1,
      gap: 2,
    },
    greeting: {
      fontFamily: fonts.bold,
      fontSize: compact ? typography.size.lg : typography.size.xl,
      color: colors.heading,
    },
    subtitle: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    navRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    navPill: {
      borderRadius: radius.statusPill,
      paddingVertical: spacing.sm - 2,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    navPillActive: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accentSoft,
    },
    navPillDisabled: {
      opacity: 0.5,
    },
    navLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.inactiveTab,
    },
    ordersDot: {
      position: 'absolute',
      top: 4,
      right: 6,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.splashBackground,
    },
    ordersDotWarning: {
      backgroundColor: colors.danger,
    },
    navLabelActive: {
      fontFamily: fonts.bold,
      color: colors.accent,
    },
    navLabelDisabled: {
      color: colors.muted,
    },
    avatar: {
      width: dimensions.avatarSize,
      height: dimensions.avatarSize,
      borderRadius: dimensions.avatarSize / 2,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitial: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md,
      color: colors.textOnAccent,
    },
    skeletonNameShape: {
      alignSelf: 'flex-start',
      width: 140,
      height: compact ? typography.size.lg : typography.size.xl,
      borderRadius: radius.field,
      backgroundColor: colors.actionBg,
    },
    skeletonAvatarShape: {
      width: dimensions.avatarSize,
      height: dimensions.avatarSize,
      borderRadius: dimensions.avatarSize / 2,
      backgroundColor: colors.actionBg,
    },
    maxWidth: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.xl,
    },
  });
