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
      borderRadius: chef ? 22 : radius.ticketCard,
      overflow: 'hidden',
      ...(chef ? {} : shadow),
    },
    body: {
      flexDirection: 'row',
      gap: spacing.md,
      padding: spacing.md,
    },
    thumb: {
      width: s(108),
      height: s(108),
      alignSelf: chef ? 'flex-start' : 'center',
      borderRadius: chef ? 12 : radius.field,
      overflow: 'hidden',
    },
    content: {
      gap: spacing.xs,
      paddingTop: 0,
      paddingRight: chef ? spacing.xs + 2 : 0,
      paddingLeft: 0,
    },
    side: {
      flex: 1,
      minWidth: 0,
      minHeight: chef ? undefined : s(108),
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
      fontSize: typography.size.lg,
      color: colors.heading,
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
    footerRow: {
      marginTop: 'auto',
      paddingTop: spacing.sm,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    actionSlot: {
      flexShrink: 1,
      alignItems: 'flex-end',
    },
    addButton: {
      minWidth: s(84),
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      backgroundColor: colors.accent,
      borderRadius: radius.control,
      paddingHorizontal: spacing.md,
    },
    addButtonLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.onPrimary,
    },
    unavailableLabel: {
      minHeight: 40,
      flexShrink: 1,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    unavailableLabelText: {
      flexShrink: 1,
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.muted,
      textAlign: 'right',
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
      borderColor: colors.textOnSurface,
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
      color: colors.textOnSurface,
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
