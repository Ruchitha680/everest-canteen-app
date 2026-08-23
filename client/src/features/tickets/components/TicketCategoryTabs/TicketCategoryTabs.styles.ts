import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

interface TicketCategoryTabsStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, radius, spacing, typography, fonts, dimensions }: Theme,
  { compact }: TicketCategoryTabsStyleParams,
) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      height: compact ? 48 : dimensions.ticketTabHeight,
      borderRadius: radius.statusPill,
      paddingHorizontal: 24,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.inactiveCategoryBorder,
    },
    pillActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    pillPressed: {
      opacity: 0.85,
    },
    emoji: {
      fontSize: 18,
    },
    label: {
      fontFamily: typography.family.medium,
      fontSize: 18,
      color: colors.textSecondary,
    },
    labelActive: {
      fontFamily: fonts.bold,
      color: colors.textOnAccent,
    },
  });
