import { StyleSheet } from 'react-native';
import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors, typography }: Theme) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    eyeIcon: {
      fontFamily: typography.family.icon,
      fontSize: typography.iconSize.md,
      color: colors.muted,
      padding: 4,
    },
  });
