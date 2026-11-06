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
      paddingTop: spacing.xl + topInset,
      paddingBottom: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: dimensions.avatarSize,
      gap: compact ? spacing.sm : spacing.md,
      paddingVertical: spacing.xs,
    },
    greetingBlock: {
      flex: 1,
      flexShrink: 1,
      minWidth: 0,
      gap: spacing.xs,
    },
    greeting: {
      ...(compact
        ? typography.textStyles.headerGreetingCompact
        : typography.textStyles.headerGreeting),
      letterSpacing: typography.letterSpacing.tight,
    },
    subtitle: {
      ...typography.textStyles.headerSubtitle,
      letterSpacing: typography.letterSpacing.normal,
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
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
    rightGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 0,
      flexWrap: 'nowrap',
      gap: spacing.sm,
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
