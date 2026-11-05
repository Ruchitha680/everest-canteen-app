import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  dimensions,
  spacing,
  typography,
}: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    scroll: {
      flex: 1,
    },
    row: {
      flexDirection: 'row',
      gap: spacing.md,
      paddingVertical: spacing.xs,
    },
    addButton: {
      width: dimensions.addCategoryButtonSize,
      height: dimensions.addCategoryButtonSize,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.accentSoft,
      borderWidth: dimensions.borderWidthStrong,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      borderRadius: dimensions.addCategoryButtonSize / 2,
    },
    addButtonPressed: {
      opacity: 0.75,
    },
    addIcon: {
      fontFamily: typography.family.medium,
      fontSize: typography.size[18],
      color: colors.accent,
      lineHeight: typography.lineHeight[18],
      textAlign: 'center',
    },
  });
