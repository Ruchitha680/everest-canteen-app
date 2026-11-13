import { StyleSheet } from 'react-native';

import type { Theme } from '../../../../theme/theme';

export function createStyles(theme: Theme) {
  const { profile } = theme;

  return StyleSheet.create({
    actions: {
      alignSelf: 'stretch',
      gap: profile.actionGap,
    },
  });
}
