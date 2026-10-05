import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    fill: {
      width: '100%',
      height: '100%',
      backgroundColor: colors.surface,
    },
    hidden: {
      opacity: 0,
    },
    dimmed: {
      opacity: 0.55,
    },
  });
