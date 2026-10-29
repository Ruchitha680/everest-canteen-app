import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/theme';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    completingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    completingText: {
      fontFamily: theme.typography.family.semibold,
      fontSize: theme.typography.size.md,
      lineHeight: theme.typography.lineHeight[16],
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
  });
