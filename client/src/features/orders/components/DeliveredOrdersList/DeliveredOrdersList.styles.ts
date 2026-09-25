import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, fonts, spacing }: Theme) =>
  StyleSheet.create({
    emptyScreen: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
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
