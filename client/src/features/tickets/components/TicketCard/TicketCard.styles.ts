import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, dimensions, fonts, spacing, radius }: Theme,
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
      fontSize: s(22),
      lineHeight: s(28),
      color: colors.heading,
    },
    metaStack: {
      alignItems: 'flex-start',
      gap: spacing.xl - 4,
      marginTop: spacing.md,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    metaLine: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    location: {
      fontFamily: fonts.regular,
      fontSize: 16,
      lineHeight: 22,
      color: colors.muted,
      flexShrink: 1,
    },
    time: {
      fontFamily: fonts.regular,
      fontSize: 15,
      lineHeight: 21,
      color: colors.muted,
    },
    badge: {
      alignSelf: 'flex-start',
      borderRadius: radius.statusPill,
      paddingHorizontal: spacing.md + 2,
      paddingVertical: spacing.xs + 2,
    },
    badgeOpen: {
      backgroundColor: colors.lightDelete,
    },
    badgeOpenText: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      color: colors.error,
    },
    badgeResolved: {
      backgroundColor: colors.lightGreen,
    },
    badgeResolvedText: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      color: colors.green,
    },
    resolvePill: {
      flexDirection: 'row',
      alignItems: 'center',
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
      fontSize: 13,
      color: colors.green,
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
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
      fontSize: 13,
      color: colors.textSecondary,
    },
    raisedByBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    raisedByText: {
      fontFamily: fonts.regular,
      fontSize: 13,
      color: colors.textSecondary,
    },
  });
};
