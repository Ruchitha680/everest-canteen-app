import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface AppHeaderStyleParams {
  compact: boolean;
  topInset: number;
  gutter?: number;
}

export const createStyles = (
  { colors, radius, spacing, typography, dimensions }: Theme,
  { compact, topInset, gutter = spacing.xl }: AppHeaderStyleParams,
) =>
  StyleSheet.create({
    header: {
      paddingTop: (compact ? spacing.xl : spacing.xxl) + topInset,
      paddingBottom: spacing.md,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.sm,
    },
    greetingBlock: {
      flex: 1,
      flexShrink: 1,
      gap: spacing.xs,
    },
    greeting: {
      fontFamily: typography.family.display,
      fontSize: compact ? typography.size[24] : typography.size[28],
      lineHeight: compact
        ? typography.lineHeight[24]
        : typography.lineHeight[28],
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
      position: 'relative',
      borderRadius: radius.statusPill,
      paddingVertical: spacing.sm - 2,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.navBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    navPillActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    navPillDisabled: {
      opacity: 0.5,
    },
    navLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
    },
    ordersBadge: {
      position: 'absolute',
      top: -6,
      right: -6,
      minWidth: 16,
      height: 16,
      paddingHorizontal: 3,
      borderRadius: 8,
      backgroundColor: colors.onSplash,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ordersBadgeText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size[11],
      lineHeight: typography.lineHeight[11],
      color: colors.card,
    },
    navLabelActive: {
      fontFamily: typography.family.semibold,
      color: colors.onPrimary,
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
      fontFamily: typography.family.display,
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
      paddingHorizontal: gutter,
    },
  });
