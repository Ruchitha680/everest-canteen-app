import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({
  colors,
  radius,
  spacing,
  typography,
  fonts,
}: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: spacing.sm + 2,
      paddingVertical: spacing.xs,
    },
    addButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: colors.accent,
      borderRadius: radius.category,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.lg,
    },
    addButtonPressed: {
      opacity: 0.7,
    },
    addIcon: {
      fontFamily: fonts.semibold,
      fontSize: typography.size.md,
      color: colors.accent,
      lineHeight: typography.size.md,
    },
    addLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.accent,
    },
  });
