import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { colors, fonts, spacing, typography } = theme;

  return StyleSheet.create({
    rowLast: {
      borderBottomWidth: 0,
    },
    legalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: spacing.md,
    },
    legalText: {
      flex: 1,
      fontFamily: fonts.semibold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
  });
}
