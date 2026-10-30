import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { colors, spacing, typography } = theme;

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
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: colors.heading,
    },
  });
}
