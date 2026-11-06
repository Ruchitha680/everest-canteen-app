import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ spacing }: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    scroll: {
      flex: 1,
    },
    row: {
      flexDirection: 'row',
      gap: spacing.md,
      paddingVertical: spacing.xs,
    },
  });
