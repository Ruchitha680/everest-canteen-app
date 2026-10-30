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
      fontSize: typography.size.md,
    },
    sectionTitle: {
      flexShrink: 1,
      fontFamily: typography.family.extrabold,
      fontSize: compact ? typography.size.md : typography.size.lg,
      color: colors.heading,
    },
    headingDeleteButton: {
      flexDirection: 'row',
      alignItems: 'center',
      marginLeft: 'auto',
      gap: spacing.xs + 2,
      paddingVertical: spacing.sm - 1,
      paddingHorizontal: spacing.md,
      borderRadius: radius.statusPill,
      backgroundColor: colors.lightDelete,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
    },
    headingDeletePressed: {
      opacity: 0.7,
    },
    headingDeleteIcon: {
      fontSize: typography.size.sm,
    },
    headingDeleteLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.delete,
    },
  });
