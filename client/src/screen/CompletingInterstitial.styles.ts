import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/theme';
import { typography } from '../theme/typography';

export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    completingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    completingText: {
      fontFamily: typography.family.semibold,
      fontSize: typography.size.md,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },
  });
