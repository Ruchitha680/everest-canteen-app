import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  shadow,
  fonts,
  dimensions,
}: Theme) =>
  StyleSheet.create({
    card: {
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radius.field,
      overflow: 'hidden',
      gap: spacing.sm,
      ...shadow,
    },
    body: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    thumb: {
      width: 120,
      minHeight: 120,
    },
    content: {
      flex: 1,
      gap: spacing.xs,
      paddingTop: spacing.md,
      paddingRight: spacing.md,
      paddingBottom: spacing.md,
    },
    contentMuted: {
      opacity: 0.55,
    },
    name: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md + 2,
      color: colors.heading,
    },
    description: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
      lineHeight: typography.size.sm + 6,
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    price: {
      fontFamily: fonts.bold,
      fontSize: typography.size.md + 2,
      color: colors.price,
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
      borderColor: colors.cardBorder,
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
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.md,
    },
    stepperRow: {
      alignItems: 'flex-end',
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.md,
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.actionBorder,
      borderRadius: radius.statusPill,
      paddingVertical: 6,
      paddingHorizontal: spacing.md,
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
      fontSize: typography.size.md,
      color: colors.textSecondary,
    },
    deleteIcon: {
      color: colors.delete,
    },
    actionLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.textSecondary,
    },
    restoreLabel: {
      color: colors.accent,
    },
    deleteLabel: {
      color: colors.delete,
    },
  });
