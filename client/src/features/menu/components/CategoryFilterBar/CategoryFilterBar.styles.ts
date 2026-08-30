import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ spacing }: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: spacing.sm + 2,
      paddingVertical: spacing.xs,
    },
  });
