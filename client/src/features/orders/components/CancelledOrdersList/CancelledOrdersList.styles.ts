import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, fonts, spacing }: Theme) =>
  StyleSheet.create({
    emptyScreen: {
      flex: 1,
      justifyContent: 'center',
    },
    loading: {
      alignSelf: 'center',
    },
    heading: {
      fontFamily: fonts.extrabold,
      fontSize: 15,
      color: colors.heading,
      marginBottom: spacing.lg,
    },
    activeOrders: {
      paddingBottom: spacing.xl,
    },
  });
