import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, fonts, spacing, radius, typography }: Theme,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
      borderRadius: radius.ticketCard,
      borderWidth: 1,
      padding: s(spacing.lg + 6),
      minHeight: s(140),
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      alignSelf: 'center',
    },
    dotGutter: {
      marginRight: spacing.md,
    },
    statusDot: {
      width: 15,
      height: 15,
      borderRadius: 7.5,
      marginTop: 7,
    },
    dotOpen: {
      backgroundColor: colors.error,
    },
    dotResolved: {
      backgroundColor: colors.success,
    },
    cardBody: {
      flex: 1,
    },
    editIconButton: {
      position: 'absolute',
      top: 0,
      right: 0,
      padding: spacing.sm,
      borderRadius: radius.button,
      zIndex: 1,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: s(typography.size.md),
      lineHeight: s(typography.size.md + 6),
      color: colors.heading,
    },
    metaStack: {
      alignItems: 'flex-start',
      gap: spacing.md + 2,
      marginTop: spacing.md,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    metaLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    location: {
      fontFamily: fonts.regular,
      fontSize: s(typography.size.sm),
      lineHeight: s(typography.size.sm + 4),
      color: colors.muted,
      flex: 1,
      flexShrink: 1,
    },
    time: {
      fontFamily: fonts.regular,
      fontSize: s(typography.size.sm),
      lineHeight: s(typography.size.sm + 4),
      color: colors.muted,
      flexShrink: 0,
      marginLeft: spacing.xs,
    },
    badge: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: s(spacing.lg + 22),
      borderRadius: radius.statusPill,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    badgeOpen: {
      backgroundColor: colors.lightDelete,
    },
    badgeOpenText: {
      fontFamily: fonts.semibold,
      fontSize: s(typography.size.xs),
      color: colors.error,
    },
    badgeResolved: {
      backgroundColor: colors.lightGreen,
    },
    badgeResolvedText: {
      fontFamily: fonts.semibold,
      fontSize: s(typography.size.xs),
      color: colors.green,
    },
    resolvePill: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: s(spacing.lg + 22),
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.greenBorder,
      backgroundColor: colors.lightGreen,
      borderRadius: radius.button,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    resolveLabel: {
      fontFamily: fonts.semibold,
      fontSize: s(typography.size.sm),
      color: colors.green,
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: s(spacing.lg + 22),
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.actionBg,
      borderRadius: radius.button,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    actionLabel: {
      fontFamily: fonts.semibold,
      fontSize: s(typography.size.sm),
      color: colors.textSecondary,
    },
    raisedByBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    raisedByText: {
      fontFamily: fonts.regular,
      fontSize: s(typography.size.sm),
      color: colors.textSecondary,
    },
  });
};
