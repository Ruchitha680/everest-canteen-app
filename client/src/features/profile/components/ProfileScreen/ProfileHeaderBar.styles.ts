import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';
import { dimensions } from '../../../../theme/dimensions';

export function createStyles(theme: Theme, topInset: number = 0) {
  const { colors, spacing, typography } = theme;

  return StyleSheet.create({
    headerBar: {
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingTop: spacing.m + topInset,
      paddingBottom: spacing.m,
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth - spacing.l * 2,
    },
    headerInnerWrap: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.l,
    },
    headerInner: {
      flexDirection: 'row',
      alignItems: 'center',
      width: '100%',
    },
    headerGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s,
    },
    backCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.actionBg,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    screenTitle: {
      fontFamily: theme.fonts.bold,
      fontSize: typography.size.lg,
      color: colors.heading,
    },
  });
}
