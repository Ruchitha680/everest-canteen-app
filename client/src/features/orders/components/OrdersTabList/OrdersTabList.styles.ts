import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ spacing }: Theme) =>
  StyleSheet.create({
    emptyScreen: {
      flex: 1,
      justifyContent: 'center',
    },
    loading: {
      alignSelf: 'center',
    },
    activeOrders: {
      paddingBottom: spacing.xl,
    },
    unacceptedNotice: {
      marginBottom: spacing.md,
    },
  });
