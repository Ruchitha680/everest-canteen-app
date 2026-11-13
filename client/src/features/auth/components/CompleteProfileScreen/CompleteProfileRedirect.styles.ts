import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

export const createStyles = ({ colors, spacing, typography }: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: typography.size[14],
      lineHeight: typography.lineHeight[14],
      color: colors.introMuted,
      textAlign: 'left',
      marginTop: spacing.xs,
    },
  });
