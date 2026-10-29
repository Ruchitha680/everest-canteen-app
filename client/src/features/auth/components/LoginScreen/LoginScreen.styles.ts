import { StyleSheet } from 'react-native';
import type { Theme } from '../../../../theme/theme';

const INTRO_TOP_PADDING = 16;

export const createStyles = (
  { colors, spacing }: Theme,
  bottomInset: number = 0,
) => {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    scroll: {
      flex: 1,
    },
    formContainer: {
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingTop: INTRO_TOP_PADDING,
      paddingBottom: spacing.l + bottomInset,
    },
  });
};
