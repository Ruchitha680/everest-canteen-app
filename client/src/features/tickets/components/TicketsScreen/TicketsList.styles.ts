import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketsListStyleParams {
  compact: boolean;
}

export const createStyles = (
  { dimensions, spacing }: Theme,
  { compact }: TicketsListStyleParams,
) =>
  StyleSheet.create({
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: spacing.lg + 4,
      paddingBottom: compact ? spacing.xxl + 40 : spacing.xxl + 8,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
    },
    cardSeparator: {
      height: spacing.md + 2,
    },
  });
