import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme/theme';
import { dimensions } from '../../theme/dimensions';

export function createStyles(theme: Theme, topInset: number = 0) {
  const { colors, spacing, typography } = theme;

  return StyleSheet.create({
    headerBar: {
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingTop: spacing.m + topInset,
      paddingBottom: spacing.m,
      width: '100%',
    },
    headerBarBorderless: {
      borderBottomWidth: 0,
    },
    headerInner: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      width: '100%',
      maxWidth: dimensions.menuCardMaxWidth,
      paddingHorizontal: spacing.xl,
    },
    headerGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.s,
      flexShrink: 1,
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
      fontFamily: theme.typography.family.display,
      fontSize: typography.size[24],
      lineHeight: typography.lineHeight[24],
      color: colors.heading,
      flexShrink: 1,
    },
  });
}
