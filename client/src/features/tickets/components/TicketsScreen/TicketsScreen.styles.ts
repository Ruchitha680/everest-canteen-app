import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketsScreenStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, spacing, dimensions, fonts, typography }: Theme,
  { compact }: TicketsScreenStyleParams,
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: spacing.xl,
      paddingBottom: compact ? spacing.xxl + 40 : spacing.xxl + 8,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
    },
    listHeader: {
      paddingBottom: spacing.md,
    },
    cardSeparator: {
      height: spacing.md + 2,
    },
    filterBarSticky: {
      backgroundColor: colors.surface,
      paddingTop: 0,
      paddingBottom: spacing.md,
    },
    filterItem: {
      marginBottom: compact ? spacing.lg + 8 : spacing.md,
    },
    actionError: {
      marginTop: spacing.lg,
      marginBottom: spacing.md,
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.error,
    },
  });
