import { StyleSheet } from 'react-native';

import type { Theme } from '../../theme/theme';

export const createStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    body: {
      flex: 1,
    },
  });
