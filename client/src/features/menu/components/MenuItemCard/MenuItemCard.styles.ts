import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography, shadow, fonts, dimensions }: Theme,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    card: {
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radius.field,
      overflow: 'hidden',
      ...shadow,
    },
    body: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    // Flush against the card's top, left and bottom edges; the card's
    // overflow clipping supplies the matching corner radii.
    thumb: {
      width: s(116),
    },
    content: {
      gap: spacing.xs,
      paddingTop: spacing.xs + 2,
      paddingRight: spacing.xs + 2,
      paddingLeft: 0,
    },
    /* Right-hand column: copy on top, actions pinned to the bottom,
       letting the photo span the card's full height. */
    side: {
      flex: 1,
    },
    contentMuted: {
      opacity: 0.55,
    },
    name: {
      fontFamily: fonts.bold,
      fontSize: s(typography.size.md),
      color: colors.heading,
    },
    description: {
      fontFamily: typography.family.regular,
      fontSize: s(typography.size.sm),
      color: colors.textSecondary,
      lineHeight: s(typography.size.sm + 4),
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    price: {
      fontFamily: fonts.bold,
      fontSize: s(typography.size.md),
      color: colors.price,
    },
    minNote: {
      fontFamily: typography.family.regular,
      fontSize: s(typography.size.xs),
      color: colors.muted,
    },
    badgeRow: {
      position: 'absolute',
      left: spacing.sm,
      bottom: spacing.sm,
      flexDirection: 'row',
      gap: spacing.xs,
    },
    unavailableBadge: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radius.statusPill,
      paddingVertical: 2,
      paddingHorizontal: spacing.sm,
    },
    unavailableText: {
      fontFamily: typography.family.semibold,
      fontSize: s(typography.size.xs),
      color: colors.textSecondary,
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginTop: 'auto',
      paddingTop: spacing.xs,
      paddingRight: spacing.xs + 2,
      paddingBottom: spacing.xs + 2,
    },
    stepperRow: {
      alignItems: 'flex-end',
      marginTop: 'auto',
      paddingRight: spacing.xs + 2,
      paddingBottom: spacing.xs + 2,
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.actionBorder,
      borderRadius: radius.statusPill,
      paddingVertical: spacing.xs + 1,
      paddingHorizontal: spacing.xs + 2,
    },
    restorePill: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accentSoft,
    },
    deletePill: {
      backgroundColor: colors.lightDelete,
      borderColor: colors.deleteBorder,
    },
    actionIcon: {
      fontSize: s(typography.size.sm),
      color: colors.textSecondary,
    },
    deleteIcon: {
      color: colors.delete,
    },
    actionLabel: {
      fontFamily: typography.family.medium,
      fontSize: s(typography.size.xs),
      color: colors.textSecondary,
    },
    restoreLabel: {
      color: colors.accent,
    },
    deleteLabel: {
      color: colors.delete,
    },
  });
};
