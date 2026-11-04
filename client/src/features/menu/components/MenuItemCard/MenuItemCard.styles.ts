import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = (
  { colors, radius, spacing, typography, shadow, dimensions }: Theme,
  sizes: {
    scale: (base: number) => number;
    stackedActions?: boolean;
  } = {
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
      borderColor: colors.border,
      borderRadius: radius.field,
      overflow: 'hidden',
      ...shadow,
    },
    body: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    thumb: {
      width: s(116),
      height: s(116),
      alignSelf: 'flex-start',
    },
    content: {
      gap: spacing.xs,
      paddingTop: spacing.xs + 2,
      paddingRight: spacing.xs + 2,
      paddingLeft: 0,
    },
    side: {
      flex: 1,
    },
    contentMuted: {
      opacity: 0.55,
    },
    name: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
    description: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
      lineHeight: typography.lineHeight[14],
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.sm,
    },
    price: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.accent,
    },
    minNote: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.xs,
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
      borderColor: colors.border,
      borderRadius: radius.statusPill,
      paddingVertical: 2,
      paddingHorizontal: spacing.sm,
    },
    unavailableText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'nowrap',
      gap: spacing.sm,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: spacing.sm + 2,
    },
    footerStacked: {
      gap: spacing.xs + 2,
      paddingHorizontal: spacing.xs + 2,
    },
    stepperRow: {
      alignItems: 'flex-end',
      marginTop: 'auto',
      paddingRight: spacing.xs + 2,
      paddingBottom: spacing.xs + 2,
    },
    actionPill: {
      flex: 1,
      minWidth: 0,
      height: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.statusPill,
      paddingHorizontal: spacing.xs + 2,
    },
    actionPillStacked: {
      height: 52,
      flexDirection: 'column',
      gap: 2,
      paddingHorizontal: spacing.xs,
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
      fontSize: typography.iconSize.sm,
      color: colors.textSecondary,
    },
    deleteIcon: {
      color: colors.delete,
    },
    actionLabel: {
      flexShrink: 1,
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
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
