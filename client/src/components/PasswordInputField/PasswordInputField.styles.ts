import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, fonts }: Theme) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    eyeIcon: {
      fontFamily: fonts.icons,
      fontSize: 22,
      color: colors.muted,
      padding: 4,
    },
  });
