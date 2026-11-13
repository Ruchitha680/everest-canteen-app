import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface MenuCategoryHeadingStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, spacing, typography, radius, dimensions }: Theme,
  { compact }: MenuCategoryHeadingStyleParams,
) =>
  StyleSheet.create({
    sectionHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginTop: 0,
    },
    headingLeft: {
      flex: 1,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    sectionEmoji: {
      fontSize: typography.size.md,
    },
    sectionTitle: {
      ...typography.wrap,
      fontFamily: typography.family.display,
      fontSize: compact ? typography.size[24] : typography.size[28],
      lineHeight: compact
        ? typography.lineHeight[24]
        : typography.lineHeight[28],
      color: colors.heading,
    },
    headingActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    headingDeleteButton: {
      width: dimensions.categoryDeleteButtonSize,
      height: dimensions.categoryDeleteButtonSize,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.control,
      backgroundColor: colors.lightDelete,
      borderWidth: 1,
      borderColor: colors.deleteBorder,
    },
    headingDeleteIcon: {
      fontSize: typography.size.sm,
    },
    addItemButton: {
      minHeight: dimensions.actionButtonMinHeight,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      backgroundColor: colors.accentSoft,
      borderWidth: dimensions.borderWidthStrong,
      borderColor: colors.black,
      borderRadius: radius.control,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.md,
    },
    addItemIcon: {
      fontSize: typography.size.md,
    },
    addItemLabel: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.sm,
      color: colors.heading,
    },
    pressed: {
      opacity: 0.72,
    },
  });
