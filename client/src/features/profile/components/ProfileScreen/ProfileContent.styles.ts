import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { colors, spacing } = theme;

  return StyleSheet.create({
    loadingArea: {
      minHeight: 220,
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorDetail: {
      textAlign: 'center',
      color: colors.textSecondary,
      marginBottom: spacing.md,
    },
    errorTitle: {
      textAlign: 'center',
      marginBottom: spacing.lg,
      color: colors.error,
    },
  });
}
