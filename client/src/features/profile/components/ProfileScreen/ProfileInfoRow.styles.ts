import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { colors, spacing, typography } = theme;

  return StyleSheet.create({
    row: {
      alignSelf: 'stretch',
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: spacing.md,
    },
    rowLast: {
      borderBottomWidth: 0,
    },
    rowLabel: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.sm,
      color: colors.muted,
      marginBottom: spacing.sm,
    },
    rowValue: {
      fontFamily: typography.family.medium,
      fontSize: typography.size.md,
      color: colors.text,
    },
  });
}
