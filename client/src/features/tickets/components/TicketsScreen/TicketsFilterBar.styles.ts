import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketsFilterBarStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, spacing }: Theme,
  { compact }: TicketsFilterBarStyleParams,
) =>
  StyleSheet.create({
    listHeader: {
      paddingBottom: spacing.md,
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
