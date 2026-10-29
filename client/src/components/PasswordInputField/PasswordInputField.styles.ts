import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, fonts, typography }: Theme) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    eyeIcon: {
      fontFamily: fonts.icons,
      fontSize: typography.iconSize.md,
      color: colors.muted,
      padding: 4,
    },
  });
