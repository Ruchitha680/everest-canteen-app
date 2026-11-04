import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import { chefMenuTones } from '../../theme/chefMenuTones';

interface MenuItemCardStyleParams {
  scale: (base: number) => number;
  chef: boolean;
}

export const createStyles = (
  { colors, radius, spacing, typography, shadow, dimensions }: Theme,
  { scale: s, chef }: MenuItemCardStyleParams = {
    scale: (base: number) => Math.round(base),
    chef: false,
  },
) =>
  StyleSheet.create({
    card: {
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: chef ? 22 : radius.field,
      overflow: 'hidden',
      ...(chef ? {} : shadow),
    },
    body: {
      flexDirection: 'row',
      gap: chef ? spacing.md : spacing.sm,
      padding: chef ? spacing.md : 0,
    },
    thumb: {
      width: s(116),
      height: s(116),
      alignSelf: 'flex-start',
      borderRadius: chef ? 12 : 0,
      overflow: 'hidden',
    },
    content: {
      gap: spacing.xs,
      paddingTop: chef ? 0 : spacing.xs + 2,
      paddingRight: chef ? 0 : spacing.xs + 2,
      paddingLeft: 0,
    },
    side: {
      flex: 1,
      minWidth: 0,
    },
    contentMuted: {
      opacity: 0.55,
    },
    name: {
      fontFamily: typography.family.semibold,
      fontSize: chef ? typography.size.lg : typography.size.md,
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
      fontSize: chef ? typography.size.lg : typography.size.md,
      color: chef ? colors.heading : colors.accent,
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
    stepperRow: {
      alignItems: 'flex-end',
      marginTop: 'auto',
      paddingRight: spacing.xs + 2,
      paddingBottom: spacing.xs + 2,
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.md,
    },
    actionButton: {
      flex: 1,
      minWidth: 0,
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.control,
      paddingHorizontal: spacing.xs,
    },
    editButton: {
      borderWidth: 1.5,
      borderColor: colors.textSecondary,
    },
    actionPressed: {
      opacity: 0.72,
    },
    availabilityActivePill: {
      backgroundColor: chefMenuTones.availableTint,
      borderColor: chefMenuTones.availableBorder,
    },
    availabilityPausedPill: {
      borderColor: colors.textSecondary,
    },
    deletePill: {
      borderColor: colors.textSecondary,
    },
    actionIcon: {
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    actionLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.text,
    },
    availabilityActiveLabel: {
      color: colors.textOnAccent,
    },
    availabilityPausedLabel: {
      color: colors.muted,
    },
    deleteLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.text,
    },
  });
