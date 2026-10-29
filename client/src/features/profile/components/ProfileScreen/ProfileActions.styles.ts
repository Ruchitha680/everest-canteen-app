import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { spacing } = theme;

  return StyleSheet.create({
    actions: {
      alignSelf: 'stretch',
      gap: spacing.md,
    },
  });
}
