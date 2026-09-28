import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';
import {
  INTRO_SUBTITLE_LINE_HEIGHT,
  INTRO_SUBTITLE_SIZE,
} from '../LoginScreen/LoginScreen.styles';

export const createStyles = ({ colors, spacing, typography }: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    subtitle: {
      fontFamily: typography.family.regular,
      fontSize: INTRO_SUBTITLE_SIZE,
      lineHeight: INTRO_SUBTITLE_LINE_HEIGHT,
      color: colors.introMuted,
      textAlign: 'left',
      marginTop: spacing.xs,
    },
  });
