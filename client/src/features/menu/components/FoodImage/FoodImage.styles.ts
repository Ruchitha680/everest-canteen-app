import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    fill: {
      width: '100%',
      height: '100%',
      /**
       * `resizeMode="contain"` leaves the photo's own shape intact, so the bars
       * either side of a tall or wide image show this instead of the card.
       */
      backgroundColor: colors.surface,
    },
    hidden: {
      opacity: 0,
    },
    dimmed: {
      opacity: 0.55,
    },
  });
