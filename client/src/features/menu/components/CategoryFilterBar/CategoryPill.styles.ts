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
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.inactiveCategoryBorder,
      borderRadius: radius.category,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.lg,
    },
    pillActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    pillPressed: {
      opacity: 0.8,
    },
    emoji: {
      fontSize: typography.size.sm,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.textSecondary,
    },
    labelActive: {
      fontFamily: fonts.bold,
      color: colors.textOnAccent,
    },
  });
