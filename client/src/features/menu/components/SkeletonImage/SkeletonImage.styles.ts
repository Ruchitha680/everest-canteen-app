import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, radius }: Theme) =>
  StyleSheet.create({
    block: {
      backgroundColor: colors.actionBg,
      borderRadius: radius.field,
      justifyContent: 'center',
      alignItems: 'center',
    },
    dimmed: {
      opacity: 0.45,
    },
  });
