import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, fonts, spacing }: Theme) =>
  StyleSheet.create({
    heading: {
      fontFamily: fonts.extrabold,
      fontSize: 15,
      color: colors.heading,
      marginBottom: spacing.lg,
    },
    sectionHeading: {
      marginTop: spacing.xxl + 11,
    },
    activeOrders: {
      paddingBottom: spacing.xl,
    },
  });
