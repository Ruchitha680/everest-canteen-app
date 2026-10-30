import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const MAX_TOOLTIP_WIDTH = 150;

export const createStyles = (
  { colors, radius, spacing, typography }: Theme,
  sizes: { scale: (base: number) => number } = {
    scale: (base: number) => Math.round(base),
  },
) => {
  const s = sizes.scale;
  return StyleSheet.create({
    lineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md + 8,
      gap: spacing.md,
    },
    lineInfo: {
      flex: 1,
      gap: spacing.sm,
    },
    imageBox: {
      width: s(70),
      height: s(70),
      borderRadius: s(17),
      overflow: 'hidden',
      backgroundColor: colors.actionBg,
    },
    name: {
      fontFamily: typography.family.regular,
      fontSize: typography.size.sm,
      lineHeight: typography.lineHeight[14],
      color: colors.heading,
      ...typography.wrap,
    },
    nameStrikethrough: {
      textDecorationLine: 'line-through',
      color: colors.muted,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flexShrink: 1,
    },
    nameGutter: {
      width: MAX_TOOLTIP_WIDTH,
    },
    unavailableBadge: {
      backgroundColor: colors.lightDelete,
      borderRadius: 6,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    unavailableBadgeText: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.xs,
      color: colors.delete,
    },
    lineUnavailable: {
      opacity: 0.5,
    },
    removeButton: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 28,
      height: 28,
      borderRadius: radius.control,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    metaControls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    metaStepper: {
      justifyContent: 'center',
    },
    price: {
      fontFamily: typography.family.bold,
      fontSize: typography.size[18],
      color: colors.accent,
    },
  });
};
