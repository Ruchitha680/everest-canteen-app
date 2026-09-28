import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketsScreenStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, spacing, dimensions }: Theme,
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
      gap: spacing.md,
    },
    filterBarSticky: {
      backgroundColor: colors.surface,
      paddingTop: 0,
      paddingBottom: spacing.md,
    },
    filterItem: {
      marginBottom: compact ? spacing.lg + 8 : spacing.md,
    },
  });
