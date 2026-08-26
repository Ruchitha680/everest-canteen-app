import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface TicketCategoryTabsStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, radius, spacing, fonts, typography }: Theme,
  { compact }: TicketCategoryTabsStyleParams,
) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + 2,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      borderRadius: radius.category,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.lg,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.inactiveCategoryBorder,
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
