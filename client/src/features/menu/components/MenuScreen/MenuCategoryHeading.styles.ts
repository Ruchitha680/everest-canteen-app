import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface MenuCategoryHeadingStyleParams {
  compact: boolean;
  bottomInset?: number;
}

export const createStyles = (
  { colors, spacing, typography, radius }: Theme,
  { compact }: MenuCategoryHeadingStyleParams,
) =>
  StyleSheet.create({
    sectionHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: 0,
    },
    sectionEmoji: {
      flexShrink: 0,
      fontSize: typography.size.md,
    },
    sectionTitle: {
      flex: 1,
      minWidth: 0,
      fontFamily: typography.family.display,
      fontSize: compact ? typography.size[24] : typography.size[28],
      lineHeight: compact
        ? typography.lineHeight[24]
        : typography.lineHeight[28],
      color: colors.heading,
    },
    headingActions: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    headingActionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 34,
      gap: spacing.xs,
      paddingHorizontal: compact ? spacing.sm + 2 : spacing.md,
      borderRadius: radius.statusPill,
      borderWidth: 1,
    },
    headingActionIcon: {
      fontSize: typography.size.sm,
    },
    headingDeleteButton: {
      backgroundColor: colors.lightDelete,
      borderColor: colors.deleteBorder,
    },
    headingAddButton: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    headingButtonPressed: {
      opacity: 0.7,
    },
    headingDeleteLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.delete,
    },
    headingAddLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.onPrimary,
    },
  });
