import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

interface TicketsListStyleParams {
  compact: boolean;
}

export const createStyles = (
  { colors, spacing, typography, fonts }: Theme,
  _params: TicketsListStyleParams,
) =>
  StyleSheet.create({
    cardList: {
      alignItems: 'flex-start',
      gap: spacing.md + 2,
    },
    actionError: {
      marginTop: spacing.lg,
      fontFamily: fonts.medium,
      fontSize: typography.size.sm,
      color: colors.error,
    },
  });
